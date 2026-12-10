import { pyRound } from "./numeric";
import type { NormalizedChart, OkResult } from "./types";

/** 63 → 5'3" */
export function feetInches(x: number): string {
  const total = pyRound(x);
  const ft = Math.floor(total / 12);
  const inch = total - ft * 12;
  return `${ft}'${inch}"`;
}

const r0 = (x: number) => String(pyRound(x));

/**
 * Spec §5.7. Named, pre-formatted facts. The explanation LLM may only refer to these by name
 * ({fact_name}); code fills in the values. Every value is copied from the result or the
 * validated chart.
 */
export function buildFacts(
  r: Omit<OkResult, "facts">,
  chartArg: NormalizedChart | NormalizedChart[],
  labels: string[] | null = null,
): Record<string, string> {
  const charts = Array.isArray(chartArg) ? chartArg : [chartArg];
  const chart = charts[0];
  const n = r.crew.headcount;
  const o = r.outside_order;
  const f: Record<string, string> = {
    headcount: String(n),
    order_skus: r.order.map((x) => `${x.quantity} × ${x.sku}`).join(", ") || "nothing",
    units_ordered: String(r.units_ordered),
    covered_people: r0(r.covered_expected),
    covered_pct: `${r0(r.covered_pct.all)}%`,
    exact_people: r0(r.covered_exact_expected),
    // one size up = covered minus exact after rounding, so the two parts always add up
    one_size_up_people: String(pyRound(r.covered_expected) - pyRound(r.covered_exact_expected)),
    not_ordered_people: r0(o.fits_chart_but_size_not_ordered),
    outside_chart_people: r0(o.outside_chart_expected),
  };
  // count + noun, so a sentence reads right for 1 ("1 person") and for more ("4 people")
  for (const k of ["covered", "exact", "one_size_up"]) {
    const v = f[`${k}_people`];
    f[`${k}_people_phrase`] = `${v} ${v === "1" ? "person" : "people"}`;
  }
  for (const sex of ["women", "men"] as const) {
    const cov = r.covered_pct[sex];
    const out = o.outside_chart_pct[sex];
    if (cov !== null && out !== null) {
      f[`covered_pct_${sex}`] = `${r0(cov)}%`;
      f[`outside_chart_pct_${sex}`] = `${r0(out)}%`;
    }
  }
  const reasons = Object.entries(o.outside_chart_by_reason);
  if (reasons.length) {
    const [top, people] = reasons[0];
    f.top_outside_reason = top;
    f.top_outside_reason_people = r0(people);
  }
  if (o.add_next.length) {
    f.best_add_sku = o.add_next[0].sku;
    f.best_add_covered_people = r0(o.add_next[0].adds_covered_expected);
    f.best_add_exact_people = r0(o.add_next[0].adds_exact_expected);
  }
  if (labels) {
    // mixed order: name each chart's end sizes; lengths from the charts that have them
    f.smallest_size = charts.map((c, k) => `${labels[k]} ${c.sizes[0]}`).join(" / ");
    f.largest_size = charts.map((c, k) => `${labels[k]} ${c.sizes[c.sizes.length - 1]}`).join(" / ");
    const Ls = charts.map((c) => c.lengths_height_in).filter((L) => L && Object.keys(L).length) as Record<string, [number, number]>[];
    if (Ls.length) {
      f.shortest_length_starts = feetInches(Math.min(...Ls.flatMap((L) => Object.values(L).map(([lo]) => lo))));
      f.tallest_length_ends = feetInches(Math.max(...Ls.flatMap((L) => Object.values(L).map(([, hi]) => hi))));
    }
    if (r.confidence.not_checked.length) f.not_checked = r.confidence.not_checked.join(", ");
    return f;
  }
  const L = chart.lengths_height_in;
  if (L && Object.keys(L).length) {
    const names = Object.keys(L);
    f.shortest_length_name = names[0];
    f.shortest_length_starts = feetInches(Math.min(...names.map((k) => L[k][0])));
    f.tallest_length_name = names[names.length - 1];
    f.tallest_length_ends = feetInches(Math.max(...names.map((k) => L[k][1])));
  }
  f.smallest_size = chart.sizes[0];
  f.largest_size = chart.sizes[chart.sizes.length - 1];
  if (r.confidence.not_checked.length) f.not_checked = r.confidence.not_checked.join(", ");
  return f;
}
