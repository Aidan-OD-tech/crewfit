import { PREDICTED_DIMS, SIMULATED_NOTE } from "./constants";
import { normalizeChart, validateChart } from "./chart";
import { validateCrew } from "./crew";
import { buildFacts } from "./facts";
import { KahanSum, cmpStr, maskedSum, pyRound } from "./numeric";
import { chooseOrder, type OrderChoice } from "./order";
import { loadPopulation } from "./population";
import { roundToTotal } from "./quantities";
import { simulateCrew } from "./simulate";
import { sizePeople } from "./size";
import type {
  BySex,
  Chart,
  Crew,
  EngineResult,
  NormalizedChart,
  OkResult,
  Population,
  RejectedResult,
  SimulatedCrew,
  SizedPeople,
} from "./types";

/** Why someone fits no chart in a mixed order when the charts give different reasons. */
export const OUTSIDE_BOTH = "outside both charts";

/**
 * Short label that prefixes a chart's SKUs in a mixed order: from the chart's name ("Women's",
 * "Men's", "Unisex"), else "Chart 1" / "Chart 2". Mirrors chart_label() in the reference.
 */
export function chartLabel(chart: Chart, i: number): string {
  const name = ` ${String(chart.name ?? "").toLowerCase()} `.replace(/['’]/g, "");
  const rules: [string[], string][] = [
    [[" women", " womens", " ladies"], "Women's"],
    [[" men ", " mens "], "Men's"],
    [[" unisex"], "Unisex"],
  ];
  for (const [words, label] of rules) if (words.some((wd) => name.includes(wd))) return label;
  return `Chart ${i + 1}`;
}

/**
 * In a mixed order the chart label decides who is offered the chart, so it can't depend on the
 * parser alone: when the parsed name says nothing about the cut, look for "women's", "men's" or
 * "unisex" in the first lines of the pasted text and put that line in the name.
 */
export function nameWithCut(name: string, text: string): string {
  if (!chartLabel({ name } as Chart, 0).startsWith("Chart ")) return name;
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 5);
  const line = lines.find((l) => !chartLabel({ name: l } as Chart, 0).startsWith("Chart "));
  if (!line) return name;
  return name && name !== "Pasted chart" ? `${name} (${line})` : line;
}

/** Labels for a mixed order (unique; falls back to Chart 1 / Chart 2), or null for one chart. */
export function chartLabels(charts: Chart[]): string[] | null {
  if (charts.length < 2) return null;
  const labels = charts.map((c, i) => chartLabel(c, i));
  return new Set(labels).size < labels.length ? charts.map((_, i) => `Chart ${i + 1}`) : labels;
}

/**
 * Who may be offered each chart in a mixed order: a women's cut goes to women only; men's,
 * unisex and unlabeled charts go to everyone (women often wear men's cuts; men rarely wear
 * women's). 1 = offered.
 */
export function offeredMasks(people: SimulatedCrew, charts: Chart[]): Uint8Array[] {
  const labels = chartLabels(charts);
  return charts.map((_, k) =>
    labels && labels[k] === "Women's" ? Uint8Array.from(people.female) : new Uint8Array(people.n).fill(1),
  );
}

/**
 * Size everyone on each chart; in a mixed order, prefix every SKU with its chart's label, and
 * a chart not offered to someone (offeredMasks) doesn't fit them.
 */
export function sizeOnCharts(people: SimulatedCrew, charts: NormalizedChart[]): SizedPeople[] {
  const labels = chartLabels(charts);
  const offered = offeredMasks(people, charts);
  return charts.map((c, k) => {
    const t = sizePeople(people, c);
    if (labels) {
      const pre = (s: string) => (s === "" ? "" : `${labels[k]} ${s}`);
      t.sku = t.sku.map((s, i) => (offered[k][i] ? pre(s) : ""));
      t.skuUp = t.skuUp.map((s, i) => (offered[k][i] ? pre(s) : ""));
      t.fitsChart = t.fitsChart.map((x, i) => (offered[k][i] ? x : 0));
    }
    return t;
  });
}

/**
 * The whole engine for one crew + one (parsed, not yet normalized) chart, or a list of two
 * charts for a mixed order. Mirrors run() in scripts/reference_engine.py.
 */
export function runEngine(crew: Crew, rawChart: Chart | Chart[], pop: Population = loadPopulation()): EngineResult {
  const errors = validateCrew(crew);
  if (errors.length) return { status: "invalid_input", errors };

  const raw = Array.isArray(rawChart) ? rawChart : [rawChart];
  const charts: NormalizedChart[] = [];
  const warnings: string[] = [];
  for (let i = 0; i < raw.length; i++) {
    const chart = normalizeChart(raw[i]);
    const v = validateChart(chart);
    if (v.problems.length) {
      const first = v.problems.find((p) => p.kind === "reject") ?? v.problems[0];
      const out: RejectedResult = { status: "rejected", reason_code: first.code, reason: first.message, problems: v.problems };
      if (raw.length > 1) out.chart_index = i;
      return out;
    }
    charts.push(chart);
    warnings.push(...v.warnings);
  }
  return summarize(crew, charts, warnings, pop);
}

/** Runs simulate → size → order → summary on already normalized and validated chart(s). */
export function summarize(
  crew: Crew,
  chart: NormalizedChart | NormalizedChart[],
  warnings: string[],
  pop: Population = loadPopulation(),
): OkResult {
  const charts = Array.isArray(chart) ? chart : [chart];
  const people = simulateCrew(pop, crew);
  const sized = sizeOnCharts(people, charts);
  const choice = chooseOrder(people, sized.length > 1 ? sized : sized[0], crew.max_skus);
  return buildSummary(crew, charts, warnings, people, sized, choice);
}

/** The summary + facts for already simulated, sized and ordered people (lets the pipeline time each step). */
export function buildSummary(
  crew: Crew,
  chartArg: NormalizedChart | NormalizedChart[],
  warnings: string[],
  people: SimulatedCrew,
  sizedArg: SizedPeople | SizedPeople[],
  choice: OrderChoice,
): OkResult {
  const charts = Array.isArray(chartArg) ? chartArg : [chartArg];
  const tables = Array.isArray(sizedArg) ? sizedArg : [sizedArg];
  const labels = chartLabels(charts);
  const { chosen, nextBest, assigned, exact, up, method } = choice;
  const n = crew.headcount;
  const w = people.crewW;
  const N = people.n;
  const women = people.female;
  const buf = new Float64Array(N);

  const and = (...masks: ArrayLike<number>[]) =>
    Uint8Array.from({ length: N }, (_, i) => (masks.every((m) => m[i]) ? 1 : 0));
  const not = (m: ArrayLike<number>) => Uint8Array.from({ length: N }, (_, i) => (m[i] ? 0 : 1));
  const sum = (mask: ArrayLike<number>) => maskedSum(w, mask, buf);

  const covered = Uint8Array.from({ length: N }, (_, i) => (exact[i] || up[i] ? 1 : 0));
  const coveredW = sum(covered);

  // quantities: expected people per chosen SKU, rounded to whole units; zero-unit lines dropped
  const demand = new Map<string, KahanSum>();
  for (let i = 0; i < N; i++) {
    if (!covered[i]) continue;
    if (!demand.has(assigned[i])) demand.set(assigned[i], new KahanSum());
    demand.get(assigned[i])!.add(w[i]);
  }
  // list the order the way a buyer reads it: chart, then chart size order, then length order
  const skuKey = (s: string): [number, number, number] => {
    const ci = labels ? Math.max(0, labels.findIndex((lab) => s.startsWith(`${lab} `))) : 0;
    const c = charts[ci];
    const body = labels ? s.slice(labels[ci].length + 1) : s;
    const sep = body.indexOf(" · ");
    const size = sep < 0 ? body : body.slice(0, sep);
    const length = sep < 0 ? "" : body.slice(sep + 3);
    const lenRank = Object.keys(c.lengths_height_in ?? {}).indexOf(length);
    return [ci, c.sizes.indexOf(size), lenRank < 0 ? 0 : lenRank];
  };
  const orderSkus = chosen
    .filter((s) => demand.has(s))
    .sort((a, b) => {
      const ka = skuKey(a);
      const kb = skuKey(b);
      return ka[0] - kb[0] || ka[1] - kb[1] || ka[2] - kb[2];
    });
  const qty = roundToTotal(
    orderSkus.map((s) => demand.get(s)!.sum * n),
    pyRound(coveredW * n),
  );
  const order = orderSkus.map((sku, i) => ({ sku, quantity: qty[i] })).filter((o) => o.quantity > 0);

  const anyWomen = women.some((x) => x === 1);
  const anyMen = women.some((x) => x === 0);
  const notWomen = not(women);
  const share = (mask: ArrayLike<number>, sub?: ArrayLike<number>) =>
    sub ? sum(and(mask, sub)) / sum(sub) : sum(mask) / sum(new Uint8Array(N).fill(1));
  const pctBySex = (mask: ArrayLike<number>): BySex => ({
    women: anyWomen ? pyRound(100 * share(mask, women), 1) : null,
    men: anyMen ? pyRound(100 * share(mask, notWomen), 1) : null,
  });
  const ppl = (mask: ArrayLike<number>) => pyRound(sum(mask) * n, 1);

  const fits = Uint8Array.from({ length: N }, (_, i) => (tables.some((t) => t.fitsChart[i]) ? 1 : 0));
  const outsideChart = not(fits);
  const notOrdered = and(fits, not(covered));
  // outside every chart offered to them: the shared reason, or "outside both charts" when they disagree
  const offered = offeredMasks(people, charts);
  const reason = Array.from({ length: N }, (_, i) => {
    let r: string | null = null;
    for (let k = 0; k < tables.length; k++) {
      if (!offered[k][i]) continue;
      const rk = tables[k].reason[i];
      r = r === null ? rk : r === rk ? r : OUTSIDE_BOTH;
    }
    return r ?? "";
  });
  // loose somewhere: on the chart the person's ordered SKU comes from
  const loose = Uint8Array.from({ length: N }, (_, i) =>
    assigned[i] !== "" && tables.some((t) => t.looseSomewhere[i] && (t.sku[i] === assigned[i] || t.skuUp[i] === assigned[i]))
      ? 1
      : 0,
  );
  const reasonMask = (r: string) =>
    Uint8Array.from({ length: N }, (_, i) => (outsideChart[i] && reason[i] === r ? 1 : 0));
  const reasonSet = [...new Set(reason.filter((_, i) => outsideChart[i]))];
  const reasonW = new Map(reasonSet.map((r) => [r, sum(reasonMask(r))]));
  const reasonNames = reasonSet.sort((a, b) => reasonW.get(b)! - reasonW.get(a)! || cmpStr(a, b));
  const byReason: Record<string, number> = {};
  const byReasonSex: Record<string, BySex<number>> = {};
  for (const r of reasonNames) {
    const m = reasonMask(r);
    byReason[r] = ppl(m);
    byReasonSex[r] = { women: ppl(and(m, women)), men: ppl(and(m, notWomen)) };
  }

  const predicted = [...new Set(charts.flatMap((c) => Object.keys(c.dims)))]
    .filter((d) => PREDICTED_DIMS.has(d))
    .sort(cmpStr);
  const notChecked = [...new Set(charts.flatMap((c) => c.unrecognized))];
  const extrapolated = Uint8Array.from(people.columns.extrapolated, (x) => (x === 1 ? 1 : 0));

  const result: Omit<OkResult, "facts"> = {
    status: "ok",
    crew,
    chart: charts.map((c) => c.name).join(" + "),
    order,
    units_ordered: order.reduce((a, o) => a + o.quantity, 0),
    covered_expected: ppl(covered),
    covered_exact_expected: ppl(exact),
    covered_one_size_up_expected: ppl(up),
    covered_but_loose_somewhere_expected: ppl(and(covered, loose)),
    covered_pct: { all: pyRound(100 * coveredW, 1), ...pctBySex(covered) },
    covered_exact_pct: { all: pyRound(100 * share(exact), 1), ...pctBySex(exact) },
    outside_order: {
      fits_chart_but_size_not_ordered: ppl(notOrdered),
      add_next: nextBest.map(({ sku, gainCovered, gainExact }) => ({
        sku,
        adds_covered_expected: pyRound(gainCovered * n, 1),
        adds_exact_expected: pyRound(gainExact * n, 1),
      })),
      outside_chart_expected: ppl(outsideChart),
      outside_chart_by_reason: byReason,
      outside_chart_by_reason_and_sex: byReasonSex,
      outside_chart_pct: pctBySex(outsideChart),
    },
    confidence: {
      predicted_dims_used: predicted,
      measured_dims_only: predicted.length === 0,
      pct_crew_outside_army_range: pyRound(100 * share(extrapolated), 1),
      simulated_people: N,
      not_checked: notChecked,
      order_method: method,
      note: SIMULATED_NOTE,
    },
    warnings,
  };
  if (labels) result.charts = labels.map((label, k) => ({ label, name: charts[k].name }));
  return { ...result, facts: buildFacts(result, charts, labels) };
}

