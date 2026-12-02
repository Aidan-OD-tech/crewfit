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
  SimulatedCrew,
  SizedPeople,
} from "./types";

/**
 * The whole engine for one crew + one (parsed, not yet normalized) chart.
 * Mirrors run() in scripts/reference_engine.py.
 */
export function runEngine(crew: Crew, rawChart: Chart, pop: Population = loadPopulation()): EngineResult {
  const errors = validateCrew(crew);
  if (errors.length) return { status: "invalid_input", errors };

  const chart = normalizeChart(rawChart);
  const { problems, warnings } = validateChart(chart);
  if (problems.length) {
    const first = problems.find((p) => p.kind === "reject") ?? problems[0];
    return { status: "rejected", reason_code: first.code, reason: first.message, problems };
  }
  return summarize(crew, chart, warnings, pop);
}

/** Runs simulate → size → order → summary on an already normalized and validated chart. */
export function summarize(
  crew: Crew,
  chart: NormalizedChart,
  warnings: string[],
  pop: Population = loadPopulation(),
): OkResult {
  const people = simulateCrew(pop, crew);
  const sized = sizePeople(people, chart);
  const choice = chooseOrder(people, sized, crew.max_skus);
  return buildSummary(crew, chart, warnings, people, sized, choice);
}

/** The summary + facts for already simulated, sized and ordered people (lets the pipeline time each step). */
export function buildSummary(
  crew: Crew,
  chart: NormalizedChart,
  warnings: string[],
  people: SimulatedCrew,
  sized: SizedPeople,
  choice: OrderChoice,
): OkResult {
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
  // list the order the way a buyer reads it: chart size order, then length order
  const sizeRank = new Map(chart.sizes.map((s, i) => [s, i]));
  const lenRank = new Map(Object.keys(chart.lengths_height_in ?? {}).map((l, i) => [l, i]));
  const skuKey = (s: string): [number, number] => {
    const sep = s.indexOf(" · ");
    const size = sep < 0 ? s : s.slice(0, sep);
    const length = sep < 0 ? "" : s.slice(sep + 3);
    return [sizeRank.get(size)!, lenRank.get(length) ?? 0];
  };
  const orderSkus = chosen
    .filter((s) => demand.has(s))
    .sort((a, b) => {
      const [a0, a1] = skuKey(a);
      const [b0, b1] = skuKey(b);
      return a0 - b0 || a1 - b1;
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

  const fits = sized.fitsChart;
  const outsideChart = not(fits);
  const notOrdered = and(fits, not(covered));
  const reasonMask = (r: string) =>
    Uint8Array.from({ length: N }, (_, i) => (outsideChart[i] && sized.reason[i] === r ? 1 : 0));
  const reasonSet = [...new Set(sized.reason.filter((_, i) => outsideChart[i]))];
  const reasonW = new Map(reasonSet.map((r) => [r, sum(reasonMask(r))]));
  const reasonNames = reasonSet.sort((a, b) => reasonW.get(b)! - reasonW.get(a)! || cmpStr(a, b));
  const byReason: Record<string, number> = {};
  const byReasonSex: Record<string, BySex<number>> = {};
  for (const r of reasonNames) {
    const m = reasonMask(r);
    byReason[r] = ppl(m);
    byReasonSex[r] = { women: ppl(and(m, women)), men: ppl(and(m, notWomen)) };
  }

  const predicted = Object.keys(chart.dims)
    .filter((d) => PREDICTED_DIMS.has(d))
    .sort(cmpStr);
  const extrapolated = Uint8Array.from(people.columns.extrapolated, (x) => (x === 1 ? 1 : 0));

  const result: Omit<OkResult, "facts"> = {
    status: "ok",
    crew,
    chart: chart.name,
    order,
    units_ordered: order.reduce((a, o) => a + o.quantity, 0),
    covered_expected: ppl(covered),
    covered_exact_expected: ppl(exact),
    covered_one_size_up_expected: ppl(up),
    covered_but_loose_somewhere_expected: ppl(and(covered, sized.looseSomewhere)),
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
      not_checked: [...chart.unrecognized],
      order_method: method,
      note: SIMULATED_NOTE,
    },
    warnings,
  };
  return { ...result, facts: buildFacts(result, chart) };
}

