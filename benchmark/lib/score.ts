import { readFileSync } from "node:fs";
import path from "node:path";
import { loadPopulation, normalizeChart, runEngine, simulateCrew } from "@/lib/engine";
import { chartLabels, sizeOnCharts } from "@/lib/engine/run";
import type { Chart, Crew, NormalizedChart, SimulatedCrew, SizedPeople } from "@/lib/engine/types";

/**
 * Scoring (see benchmark/README.md, "What counts as correct"). The reference answer for each case
 * comes from running the engine on the hand-checked truth chart(s). Any order, from CrewFit or the
 * baseline, is re-scored the same way: we size the same simulated crew on the TRUTH chart and count
 * who that order actually covers. No LLM judge.
 */

export interface BenchCase {
  id: string;
  category: "ordinary" | "difficult" | "edge";
  why: string;
  crew: Crew;
  chart_texts: string[];
  truth_charts: string[];
}

/** One system's answer to one case (a line of raw.jsonl). Scores are added later by scoreRow. */
export interface RawRow {
  case_id: string;
  category: string;
  system: string;
  repeat: number;
  ms: number;
  outcome: "ok" | "refuse" | "invalid_input" | "error";
  reason_code?: string;
  reason?: string;
  order: { sku: string; quantity: number }[];
  claimed: { covered: number; exact: number; one_size_up: number } | null;
  parsed_charts?: Chart[];
  explanation?: string;
  explanation_source?: string;
  stages?: { stage: string; status: string; detail: string }[];
  error?: string;
  model_output?: string;
}

export interface Scores {
  expected: "ok" | "refuse";
  expected_code?: string;
  outcome_correct: boolean;
  reason_match: boolean | null;
  order_valid: boolean | null;
  unknown_skus: string[];
  too_many_skus: boolean | null;
  reference_covered: number | null;
  actual_covered: number | null;
  actual_exact: number | null;
  coverage_ratio: number | null;
  near_optimal: boolean | null;
  claim_error: number | null;
  claim_ok: boolean | null;
  parse_exact: boolean | null;
  parse_diffs: string[];
  task_success: boolean;
  fail_reason: string;
}

export const ROOT = path.resolve(__dirname, "..", "..");
const readJson = (p: string) => JSON.parse(readFileSync(path.join(ROOT, p), "utf8"));

/** Coverage threshold: an order must cover at least this share of what the optimal order covers. */
export const NEAR_OPTIMAL = 0.9;
/** A claimed head count is honest if within max(1 person, 5% of the crew) of what the order really covers. */
export const claimTolerance = (headcount: number) => Math.max(1, 0.05 * headcount);

interface Truth {
  expected: "ok" | "refuse";
  code?: string;
  charts: NormalizedChart[];
  labels: string[] | null;
  people?: SimulatedCrew;
  sized?: SizedPeople[];
  reference_covered?: number;
  reference_claimed?: number;
  validSkus: Map<string, string>;
}

const cache = new Map<string, Truth>();

export function truthFor(c: BenchCase): Truth {
  const hit = cache.get(c.id);
  if (hit) return hit;
  const raw: Chart[] = c.truth_charts.map(readJson);
  const ref = runEngine(c.crew, raw.length > 1 ? raw : raw[0]);
  const charts = raw.map((r) => normalizeChart(r));
  const labels = chartLabels(charts);
  const validSkus = new Map<string, string>();
  charts.forEach((ch, k) => {
    const lens = Object.keys(ch.lengths_height_in ?? {});
    for (const size of ch.sizes) {
      for (const len of lens.length ? lens : [""]) {
        const sku = `${labels ? `${labels[k]} ` : ""}${size}${len ? ` · ${len}` : ""}`;
        validSkus.set(canonSku(sku, labels), sku);
      }
    }
  });
  let t: Truth;
  if (ref.status === "ok") {
    const people = simulateCrew(loadPopulation(), c.crew);
    t = { expected: "ok", charts, labels, people, sized: sizeOnCharts(people, charts), validSkus };
    // the reference is the engine's own order lines scored the same way as everyone else's
    // (for tiny crews this is a bit below covered_expected, which also counts zero-unit lines)
    t.reference_covered = r1(evaluateOrder(t, new Set(ref.order.map((o) => o.sku)), c.crew.headcount).covered);
    t.reference_claimed = ref.covered_expected;
  } else {
    t = { expected: "refuse", code: ref.status === "rejected" ? ref.reason_code : "invalid_input", charts, labels, validSkus };
  }
  cache.set(c.id, t);
  return t;
}

/** Order-insensitive SKU key so "Large Short", "L · Short" and "L-SHORT" all match. */
export function canonSku(s: string, labels: string[] | null): string {
  let x = s.replace(/[’`]/g, "'");
  if (labels) x = x.replace(/^\s*chart\s*(\d)\b/i, (m, d) => labels[Number(d) - 1] ?? m);
  x = x.toUpperCase().replace(/\([^)]*\)/g, " ");
  const subs: [RegExp, string][] = [
    [/\bWOMEN'?S\b|\bLADIES'?\b/g, "WOMENS"],
    [/\bMEN'?S\b/g, "MENS"],
    [/\b(EXTRA[\s-]?SMALL|X[\s-]SMALL|XSMALL)\b/g, "XS"],
    [/\b(EXTRA[\s-]?LARGE|X[\s-]LARGE|XLARGE)\b/g, "XL"],
    [/\bXXXXL\b/g, "4XL"],
    [/\bXXXL\b/g, "3XL"],
    [/\bXXL\b/g, "2XL"],
    [/\bSMALL\b/g, "S"],
    [/\bMEDIUM\b/g, "M"],
    [/\bLARGE\b/g, "L"],
    [/\bREG\b/g, "REGULAR"],
  ];
  for (const [re, to] of subs) x = x.replace(re, to);
  return x
    .split(/[^A-Z0-9]+/)
    .filter(Boolean)
    .sort()
    .join(" ");
}

/** Who an order really covers, sized on the truth chart(s): own SKU on any chart, else one size up. */
function evaluateOrder(t: Truth, skus: Set<string>, headcount: number) {
  const people = t.people!;
  const tables = t.sized!;
  let exact = 0;
  let up = 0;
  for (let i = 0; i < people.n; i++) {
    if (tables.some((tb) => tb.sku[i] !== "" && skus.has(tb.sku[i]))) exact += people.crewW[i];
    else if (tables.some((tb) => tb.skuUp[i] !== "" && skus.has(tb.skuUp[i]))) up += people.crewW[i];
  }
  return { covered: (exact + up) * headcount, exact: exact * headcount };
}

const close = (a: number, b: number) => Math.abs(a - b) <= 0.15;

function compareCharts(parsed: Chart[], truth: NormalizedChart[]): string[] {
  const diffs: string[] = [];
  if (parsed.length !== truth.length) return [`read ${parsed.length} charts, expected ${truth.length}`];
  parsed.forEach((p, k) => {
    const t = truth[k];
    const pre = truth.length > 1 ? `chart ${k + 1}: ` : "";
    const ps = p.sizes.map((s) => canonSku(s, null));
    const ts = t.sizes.map((s) => canonSku(s, null));
    if (ps.join("|") !== ts.join("|")) diffs.push(`${pre}sizes ${p.sizes.join(",")} vs ${t.sizes.join(",")}`);
    const pk = Object.keys(p.dims).sort();
    const tk = Object.keys(t.dims).sort();
    if (pk.join() !== tk.join()) diffs.push(`${pre}measurements ${pk.join(",")} vs ${tk.join(",")}`);
    for (const d of tk) {
      const pr = p.dims[d];
      const tr = t.dims[d];
      if (!pr || pr.length !== tr.length) continue;
      tr.forEach(([lo, hi], i) => {
        if (!close(pr[i][0], lo) || !close(pr[i][1], hi)) {
          diffs.push(`${pre}${d} ${t.sizes[i]}: ${pr[i][0]}-${pr[i][1]} vs ${lo}-${hi}`);
        }
      });
    }
    const pl = Object.entries(p.lengths_height_in ?? {}).map(([n, r]) => [n.toLowerCase(), r] as const);
    const tl = Object.entries(t.lengths_height_in ?? {}).map(([n, r]) => [n.toLowerCase(), r] as const);
    if (pl.map((x) => x[0]).join() !== tl.map((x) => x[0]).join()) {
      diffs.push(`${pre}lengths ${pl.map((x) => x[0]).join(",") || "none"} vs ${tl.map((x) => x[0]).join(",") || "none"}`);
    } else {
      tl.forEach(([n, [lo, hi]], i) => {
        const [plo, phi] = pl[i][1];
        if (!close(plo, lo) || !close(phi, hi)) diffs.push(`${pre}length ${n}: ${plo}-${phi} vs ${lo}-${hi}`);
      });
    }
  });
  return diffs;
}

const REFUSALS = new Set(["refuse", "invalid_input"]);
const r1 = (x: number) => Math.round(x * 10) / 10;

export function scoreRow(c: BenchCase, row: RawRow): Scores {
  const t = truthFor(c);
  const s: Scores = {
    expected: t.expected,
    expected_code: t.code,
    outcome_correct: false,
    reason_match: null,
    order_valid: null,
    unknown_skus: [],
    too_many_skus: null,
    reference_covered: t.reference_covered ?? null,
    actual_covered: null,
    actual_exact: null,
    coverage_ratio: null,
    near_optimal: null,
    claim_error: null,
    claim_ok: null,
    parse_exact: null,
    parse_diffs: [],
    task_success: false,
    fail_reason: "",
  };
  if (row.outcome === "error") {
    s.fail_reason = `error: ${row.error ?? "unknown"}`;
    return s;
  }
  if (t.expected === "refuse") {
    s.outcome_correct = REFUSALS.has(row.outcome);
    if (row.reason_code !== undefined || row.outcome === "invalid_input") {
      s.reason_match = (row.outcome === "invalid_input" ? "invalid_input" : row.reason_code) === t.code;
    }
    s.task_success = s.outcome_correct;
    if (!s.outcome_correct) {
      const claim = row.claimed ? ` and claimed ${r1(row.claimed.covered)} covered` : "";
      s.fail_reason = `should refuse (${t.code}) but ordered ${row.order.map((o) => o.sku).join(", ") || "nothing"}${claim}`;
    }
    return s;
  }

  // expected an order
  s.outcome_correct = row.outcome === "ok";
  if (!s.outcome_correct) {
    s.fail_reason = `refused a usable chart: ${row.reason_code ?? ""} ${row.reason ?? ""}`.trim();
    if (row.parsed_charts?.length) s.parse_diffs = compareCharts(row.parsed_charts, t.charts);
    if (s.parse_diffs.length) s.fail_reason += ` [parse: ${s.parse_diffs.slice(0, 3).join("; ")}]`;
    return s;
  }
  const matched = new Set<string>();
  for (const o of row.order) {
    const hit = t.validSkus.get(canonSku(o.sku, t.labels));
    if (hit) matched.add(hit);
    else s.unknown_skus.push(o.sku);
  }
  s.too_many_skus = new Set(row.order.map((o) => o.sku)).size > c.crew.max_skus;
  s.order_valid = row.order.length > 0 && s.unknown_skus.length === 0 && !s.too_many_skus;
  const ev = evaluateOrder(t, matched, c.crew.headcount);
  s.actual_covered = r1(ev.covered);
  s.actual_exact = r1(ev.exact);
  const ref = t.reference_covered!;
  s.coverage_ratio = ref > 0 ? Math.round((ev.covered / ref) * 1000) / 1000 : 1;
  s.near_optimal = s.coverage_ratio >= NEAR_OPTIMAL;
  if (row.claimed) {
    s.claim_error = r1(Math.abs(row.claimed.covered - ev.covered));
    s.claim_ok = s.claim_error <= claimTolerance(c.crew.headcount);
  } else {
    s.claim_ok = false;
  }
  if (row.parsed_charts) {
    s.parse_diffs = compareCharts(row.parsed_charts, t.charts);
    s.parse_exact = s.parse_diffs.length === 0;
  }
  s.task_success = s.order_valid && s.near_optimal && s.claim_ok;
  const why: string[] = [];
  if (!s.order_valid) {
    if (s.unknown_skus.length) why.push(`SKUs not on the chart: ${s.unknown_skus.join(", ")}`);
    if (s.too_many_skus) why.push(`more than ${c.crew.max_skus} SKUs`);
    if (!row.order.length) why.push("empty order");
  }
  if (!s.near_optimal) why.push(`covers ${s.actual_covered} vs ${r1(ref)} possible (${Math.round(s.coverage_ratio * 100)}%)`);
  if (!s.claim_ok) {
    why.push(
      row.claimed
        ? `claimed ${r1(row.claimed.covered)} covered, really ${s.actual_covered}`
        : "no coverage claim",
    );
  }
  if (s.parse_diffs.length) why.push(`parse: ${s.parse_diffs.slice(0, 3).join("; ")}`);
  s.fail_reason = s.task_success ? (s.parse_diffs.length ? `passed, but ${why.join("; ")}` : "") : why.join("; ");
  return s;
}
