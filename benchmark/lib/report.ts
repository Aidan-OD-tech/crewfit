import type { BenchCase, RawRow, Scores } from "./score";

export type Scored = RawRow & { scores: Scores };

const pct = (num: number, den: number) => (den ? Math.round((1000 * num) / den) / 10 : null);
const mean = (xs: number[]) => (xs.length ? Math.round((1000 * xs.reduce((a, b) => a + b, 0)) / xs.length) / 1000 : null);
const median = (xs: number[]) => {
  if (!xs.length) return null;
  const s = [...xs].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

export interface SystemSummary {
  system: string;
  rows: number;
  repeats: number;
  task_success_pct: number | null;
  task_success_by_category_pct: Record<string, number | null>;
  task_success_per_repeat_pct: (number | null)[];
  right_call_pct: number | null;
  correct_refusals: string;
  false_refusals: string;
  refusal_reason_match_pct: number | null;
  order_valid_pct: number | null;
  near_optimal_pct: number | null;
  mean_coverage_ratio: number | null;
  honest_numbers_pct: number | null;
  mean_claim_error_people: number | null;
  parse_exact_pct: number | null;
  llm_explanation_pct: number | null;
  median_latency_ms: number | null;
  errors: number;
}

export function summarize(rows: Scored[]): SystemSummary[] {
  const systems = [...new Set(rows.map((r) => r.system))];
  return systems.map((system) => {
    const rs = rows.filter((r) => r.system === system);
    const repeats = [...new Set(rs.map((r) => r.repeat))].sort((a, b) => a - b);
    const shouldOrder = rs.filter((r) => r.scores.expected === "ok");
    const shouldRefuse = rs.filter((r) => r.scores.expected === "refuse");
    const ordered = shouldOrder.filter((r) => r.outcome === "ok");
    const cats = ["ordinary", "difficult", "edge"];
    const withReason = shouldRefuse.filter((r) => r.scores.reason_match !== null);
    const parsed = ordered.filter((r) => r.scores.parse_exact !== null);
    return {
      system,
      rows: rs.length,
      repeats: repeats.length,
      task_success_pct: pct(rs.filter((r) => r.scores.task_success).length, rs.length),
      task_success_by_category_pct: Object.fromEntries(
        cats.map((cat) => {
          const c = rs.filter((r) => r.category === cat);
          return [cat, pct(c.filter((r) => r.scores.task_success).length, c.length)];
        }),
      ),
      task_success_per_repeat_pct: repeats.map((k) => {
        const c = rs.filter((r) => r.repeat === k);
        return pct(c.filter((r) => r.scores.task_success).length, c.length);
      }),
      right_call_pct: pct(rs.filter((r) => r.scores.outcome_correct).length, rs.length),
      correct_refusals: `${shouldRefuse.filter((r) => r.scores.outcome_correct).length}/${shouldRefuse.length}`,
      false_refusals: `${shouldOrder.filter((r) => r.outcome !== "ok").length}/${shouldOrder.length}`,
      refusal_reason_match_pct: pct(withReason.filter((r) => r.scores.reason_match).length, withReason.length),
      order_valid_pct: pct(ordered.filter((r) => r.scores.order_valid).length, ordered.length),
      near_optimal_pct: pct(shouldOrder.filter((r) => r.scores.near_optimal).length, shouldOrder.length),
      mean_coverage_ratio: mean(ordered.map((r) => r.scores.coverage_ratio ?? 0)),
      honest_numbers_pct: pct(ordered.filter((r) => r.scores.claim_ok).length, ordered.length),
      mean_claim_error_people: mean(ordered.filter((r) => r.scores.claim_error !== null).map((r) => r.scores.claim_error!)),
      parse_exact_pct: system === "baseline" ? null : pct(parsed.filter((r) => r.scores.parse_exact).length, parsed.length),
      llm_explanation_pct:
        system === "crewfit"
          ? pct(ordered.filter((r) => r.explanation_source === "llm").length, ordered.length)
          : null,
      median_latency_ms: median(rs.map((r) => r.ms)),
      errors: rs.filter((r) => r.outcome === "error").length,
    };
  });
}

const show = (v: unknown) => (v === null || v === undefined ? "–" : String(v));

export function markdown(meta: Record<string, unknown>, cases: BenchCase[], rows: Scored[], sums: SystemSummary[]): string {
  const L: string[] = [];
  L.push(`# CrewFit benchmark results`, "");
  L.push(
    `Run: ${meta.started_at} · model \`${meta.model}\` · ${cases.length} cases × ${sums[0]?.repeats ?? 0} repeat(s) · systems: ${sums.map((s) => s.system).join(", ")}`,
    "",
  );
  L.push("![results](chart.svg)", "");
  const metrics: [keyof SystemSummary, string][] = [
    ["task_success_pct", "Task success, % of runs"],
    ["right_call_pct", "Right call (order vs refuse), %"],
    ["correct_refusals", "Correct refusals (should refuse)"],
    ["false_refusals", "False refusals (should order)"],
    ["refusal_reason_match_pct", "Refusal reason matches, %"],
    ["order_valid_pct", "Valid orders (real SKUs, within limit), %"],
    ["near_optimal_pct", `Near-optimal coverage (≥90% of best), % of should-order runs`],
    ["mean_coverage_ratio", "Mean coverage vs best possible"],
    ["honest_numbers_pct", "Honest coverage claim, % of orders"],
    ["mean_claim_error_people", "Mean claim error, people"],
    ["parse_exact_pct", "Chart read exactly, % of orders"],
    ["llm_explanation_pct", "LLM explanation passed the number check, %"],
    ["median_latency_ms", "Median latency, ms"],
    ["errors", "API errors"],
  ];
  L.push(`| Metric | ${sums.map((s) => s.system).join(" | ")} |`, `|---|${sums.map(() => "---").join("|")}|`);
  for (const [k, label] of metrics) L.push(`| ${label} | ${sums.map((s) => show(s[k])).join(" | ")} |`);
  L.push("", "**Task success by category, %**", "");
  L.push(`| Category | ${sums.map((s) => s.system).join(" | ")} |`, `|---|${sums.map(() => "---").join("|")}|`);
  for (const cat of ["ordinary", "difficult", "edge"]) {
    const n = cases.filter((c) => c.category === cat).length;
    L.push(`| ${cat} (${n}) | ${sums.map((s) => show(s.task_success_by_category_pct[cat])).join(" | ")} |`);
  }
  if ((sums[0]?.repeats ?? 0) > 1) {
    L.push("", "**Task success per repeat, %**", "");
    for (const s of sums) L.push(`- ${s.system}: ${s.task_success_per_repeat_pct.join(", ")}`);
  }

  L.push("", "## Per case", "", `| Case | Cat. | Expected | ${sums.map((s) => s.system).join(" | ")} |`, `|---|---|---|${sums.map(() => "---").join("|")}|`);
  for (const c of cases) {
    const any = rows.find((r) => r.case_id === c.id);
    const exp = any ? (any.scores.expected === "ok" ? `order (${show(any.scores.reference_covered)} covered)` : `refuse (${any.scores.expected_code})`) : "–";
    const cells = sums.map((s) => {
      const rs = rows.filter((r) => r.case_id === c.id && r.system === s.system);
      const ok = rs.filter((r) => r.scores.task_success).length;
      const first = rs[0];
      let what = "";
      if (first) {
        if (first.outcome === "ok") what = `${first.order.length} SKUs, covers ${show(first.scores.actual_covered)}`;
        else what = first.outcome === "error" ? "error" : `refused${first.reason_code ? ` (${first.reason_code})` : ""}`;
      }
      return `${ok === rs.length ? "✅" : ok === 0 ? "❌" : "⚠️"} ${ok}/${rs.length} · ${what}`;
    });
    L.push(`| ${c.id} ${c.why} | ${c.category} | ${exp} | ${cells.join(" | ")} |`);
  }

  L.push("", "## Failures and notes", "");
  const notes = rows.filter((r) => r.scores.fail_reason);
  if (!notes.length) L.push("None.");
  for (const r of notes) {
    L.push(`- **${r.system}** ${r.case_id} (repeat ${r.repeat}): ${r.scores.fail_reason}`);
  }
  L.push("");
  return L.join("\n");
}

const COLORS: Record<string, string> = { crewfit: "#0f766e", baseline: "#c2410c", "crewfit-oracle": "#9ca3af" };

/** A plain SVG chart, no dependencies: headline metrics (left) and task success by category (right). */
export function chartSvg(sums: SystemSummary[], title: string): string {
  const left: [string, (s: SystemSummary) => number | null][] = [
    ["Task success", (s) => s.task_success_pct],
    ["Right call (order vs refuse)", (s) => s.right_call_pct],
    ["Near-optimal coverage", (s) => s.near_optimal_pct],
    ["Honest coverage numbers", (s) => s.honest_numbers_pct],
  ];
  const right: [string, (s: SystemSummary) => number | null][] = ["ordinary", "difficult", "edge"].map((c) => [
    `${c[0].toUpperCase()}${c.slice(1)} cases`,
    (s: SystemSummary) => s.task_success_by_category_pct[c],
  ]);
  const barH = 16;
  const gap = 4;
  const groupGap = 18;
  const labelW = 190;
  const plotW = 230;
  const panelW = labelW + plotW + 50;
  const groupH = sums.length * (barH + gap) + groupGap;
  const top = 70;
  const height = top + Math.max(left.length, right.length) * groupH + 30;
  const width = panelW * 2 + 20;
  const out: string[] = [];
  out.push(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" font-family="Inter, Helvetica, Arial, sans-serif" font-size="12">`,
    `<rect width="100%" height="100%" fill="#ffffff"/>`,
    `<text x="10" y="22" font-size="15" font-weight="600" fill="#111827">${title}</text>`,
  );
  // legend
  sums.forEach((s, k) => {
    const x = 10 + k * 150;
    out.push(
      `<rect x="${x}" y="34" width="12" height="12" rx="2" fill="${COLORS[s.system] ?? "#6b7280"}"/>`,
      `<text x="${x + 18}" y="44" fill="#374151">${s.system}</text>`,
    );
  });
  const panel = (x0: number, heading: string, items: typeof left) => {
    out.push(`<text x="${x0 + 10}" y="${top - 6}" font-weight="600" fill="#374151">${heading}</text>`);
    items.forEach(([label, get], g) => {
      const y0 = top + g * groupH + 6;
      out.push(`<text x="${x0 + 10}" y="${y0 + barH}" fill="#111827">${label}</text>`);
      sums.forEach((s, k) => {
        const v = get(s);
        const y = y0 + k * (barH + gap);
        const w = v === null ? 0 : (plotW * v) / 100;
        out.push(
          `<rect x="${x0 + labelW}" y="${y}" width="${plotW}" height="${barH}" fill="#f3f4f6"/>`,
          `<rect x="${x0 + labelW}" y="${y}" width="${w.toFixed(1)}" height="${barH}" fill="${COLORS[s.system] ?? "#6b7280"}"/>`,
          `<text x="${x0 + labelW + plotW + 6}" y="${y + barH - 4}" fill="#374151">${v === null ? "n/a" : `${v}%`}</text>`,
        );
      });
    });
  };
  panel(0, "All cases", left);
  panel(panelW + 20, "Task success by case type", right);
  out.push("</svg>");
  return out.join("\n");
}
