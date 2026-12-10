import { buildSummary, chooseOrder, loadPopulation, oneSizeUpBySku, simulateCrew, validateChart, validateCrew } from "@/lib/engine";
import { sizeOnCharts } from "@/lib/engine/run";
import type { Crew, NormalizedChart, OkResult, Population } from "@/lib/engine/types";

/**
 * Score an order the buyer edited (spec §5, same engine, no search and no LLM): the same crew and
 * the charts CrewFit already read, with exactly these SKUs stocked. Re-running with the
 * recommended SKUs gives back the recommended result.
 */
export type RescoreResponse =
  | { status: "ok"; result: OkResult; order_one_size_up: Record<string, number> }
  | { status: "invalid_input"; errors: string[] };

export const MAX_EDITED_SKUS = 20;

export function rescoreOrder(
  crew: Crew,
  charts: NormalizedChart[],
  skus: string[],
  pop: Population = loadPopulation(),
): RescoreResponse {
  const errors = validateCrew(crew);
  if (charts.length < 1 || charts.length > 2) errors.push("send one or two charts");
  if (!Array.isArray(skus) || skus.some((s) => typeof s !== "string")) errors.push("skus must be a list of SKU names");
  else if (skus.length > MAX_EDITED_SKUS) errors.push(`at most ${MAX_EDITED_SKUS} SKUs`);
  if (errors.length) return { status: "invalid_input", errors };

  // the charts come back from the browser, so check them again before using them
  const warnings: string[] = [];
  for (const c of charts) {
    let v;
    try {
      v = validateChart(c);
    } catch {
      return { status: "invalid_input", errors: ["a chart isn't in the expected shape"] };
    }
    if (v.problems.length) return { status: "invalid_input", errors: v.problems.map((p) => p.message) };
    warnings.push(...v.warnings);
  }

  const people = simulateCrew(pop, crew);
  const sized = sizeOnCharts(people, charts);
  const choice = chooseOrder(people, sized.length > 1 ? sized : sized[0], crew.max_skus, undefined, skus);
  const result = buildSummary(crew, charts, warnings, people, sized, choice);
  return { status: "ok", result, order_one_size_up: oneSizeUpBySku(people, choice, crew.headcount) };
}
