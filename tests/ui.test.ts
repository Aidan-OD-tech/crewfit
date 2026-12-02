import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  chooseOrder,
  loadPopulation,
  normalizeChart,
  oneSizeUpBySku,
  simulateCrew,
  sizePeople,
  summarize,
} from "@/lib/engine";
import type { Chart, OkResult } from "@/lib/engine/types";
import { nextStepText, templateExplanation } from "@/lib/llm/fill";
import { checkCrew, DEMO_CREW, one, pct, toDraft } from "@/lib/ui/format";

const ROOT = path.resolve(__dirname, "..");
const readJson = (p: string) => JSON.parse(readFileSync(path.join(ROOT, p), "utf8"));

describe("crew form check", () => {
  it("accepts the demo crew", () => {
    const { crew, errors } = checkCrew(toDraft(DEMO_CREW));
    expect(errors).toEqual({});
    expect(crew).toEqual(DEMO_CREW);
  });

  it("gives a message on each bad field", () => {
    const d = { ...toDraft(DEMO_CREW), headcount: "4", pct_women: "101", max_skus: "0" };
    const { crew, errors } = checkCrew(d);
    expect(crew).toBeNull();
    expect(errors.headcount).toMatch(/At least 5/);
    expect(errors.pct_women).toBeTruthy();
    expect(errors.max_skus).toBeTruthy();
  });

  it("rejects decimals, blanks and ages out of order", () => {
    expect(checkCrew({ ...toDraft(DEMO_CREW), headcount: "35.5" }).errors.headcount).toBeTruthy();
    expect(checkCrew({ ...toDraft(DEMO_CREW), age_min: "" }).errors.age_min).toBeTruthy();
    expect(checkCrew({ ...toDraft(DEMO_CREW), age_min: "17" }).errors.age_min).toBeTruthy();
    expect(checkCrew({ ...toDraft(DEMO_CREW), age_min: "50", age_max: "30" }).errors.ages).toBeTruthy();
  });
});

describe("display formatting", () => {
  it("formats without changing the engine's numbers", () => {
    expect(one(8)).toBe("8.0");
    expect(one(19.3)).toBe("19.3");
    expect(pct(55.2)).toBe("55%");
    expect(pct(null)).toBe("—");
  });
});

describe("next step callout", () => {
  const fixture = (name: string) => readJson(`data/fixtures/crews/expected/${name}.json`) as OkResult;
  /** A result with only the left-out numbers swapped, to pin the rule's edges. */
  const withLeftOut = (
    base: OkResult,
    topReasonPeople: number,
    addNext: OkResult["outside_order"]["add_next"],
  ): OkResult => ({
    ...base,
    outside_order: {
      ...base.outside_order,
      outside_chart_by_reason: { [base.facts.top_outside_reason]: topReasonPeople },
      add_next: addNext,
    },
  });
  const sku = (name: string, covered: number) => ({ sku: name, adds_covered_expected: covered, adds_exact_expected: 0 });
  const SHORTER = `Before ordering, ask the supplier whether a length below 5'3" exists.`;

  it("men's example: still asks for a length below 5'3\"", () => {
    expect(nextStepText(fixture("01_demo_mixed_crew_mens_coverall"))).toBe(SHORTER);
  });

  it("women's example: still asks for sizes above 2XL", () => {
    expect(nextStepText(fixture("07_demo_mixed_crew_womens_coverall"))).toBe(
      "Before ordering, ask the supplier whether sizes above 2XL exist.",
    );
  });

  it("a large outside-the-chart reason beats a small SKU gain", () => {
    // 7.2 people shorter than the shortest length vs at most 0.4 newly covered by an extra SKU
    const r = fixture("09_greedy_fallback_ten_skus");
    expect(r.outside_order.outside_chart_by_reason["shorter than the shortest length"]).toBe(7.2);
    expect(Math.max(...r.outside_order.add_next.map((a) => a.adds_covered_expected))).toBe(0.4);
    expect(nextStepText(r)).toBe(SHORTER);
  });

  it("a large SKU gain beats a small outside-the-chart reason", () => {
    // 1.2 people larger than the largest size vs 2.3 newly covered by 4XL · Regular
    const r = fixture("04_all_men_mens_coverall");
    expect(r.outside_order.outside_chart_by_reason["larger than the largest size"]).toBe(1.2);
    expect(nextStepText(r)).toBe("If you can add one more SKU, 4XL · Regular helps most.");
  });

  it("picks the SKU with the most newly covered people, not the first in the add-next list", () => {
    // add_next is ranked by score, so its first SKU here (XL · Regular) newly covers nobody
    const r = fixture("04_all_men_mens_coverall");
    expect(r.outside_order.add_next[0]).toMatchObject({ sku: "XL · Regular", adds_covered_expected: 0 });
    expect(r.facts.best_add_sku).toBe("XL · Regular");
    expect(nextStepText(r)).toContain("4XL · Regular");
    expect(templateExplanation(r)).toMatch(/If you can add one more SKU, 4XL · Regular helps most\.$/);
  });

  it("shows no next step when both are under one person", () => {
    const r = fixture("16_small_all_men_no_next_step");
    expect(Math.max(...Object.values(r.outside_order.outside_chart_by_reason))).toBeLessThan(1);
    expect(Math.max(...r.outside_order.add_next.map((a) => a.adds_covered_expected))).toBeLessThan(1);
    expect(nextStepText(r)).toBeNull();
    expect(templateExplanation(r)).not.toMatch(/ask the supplier|add one more SKU/);
  });

  it("ignores a candidate under one person and counts exactly one", () => {
    const base = fixture("01_demo_mixed_crew_mens_coverall");
    expect(nextStepText(withLeftOut(base, 0.9, [sku("M · Short", 0.9)]))).toBeNull();
    expect(nextStepText(withLeftOut(base, 1.0, [sku("M · Short", 0.9)]))).toBe(SHORTER);
    expect(nextStepText(withLeftOut(base, 0.9, [sku("M · Short", 1.0)]))).toBe(
      "If you can add one more SKU, M · Short helps most.",
    );
    expect(nextStepText(withLeftOut(base, 0.9, []))).toBeNull();
  });

  it("prefers the supplier question on a tie", () => {
    const base = fixture("01_demo_mixed_crew_mens_coverall");
    expect(nextStepText(withLeftOut(base, 2.5, [sku("M · Short", 2.5)]))).toBe(SHORTER);
    expect(nextStepText(withLeftOut(base, 2.5, [sku("M · Short", 2.6)]))).toContain("M · Short");
  });
});

describe("one size up per order line", () => {
  it("adds up to the engine's one-size-up total on the demo case", () => {
    const crew = DEMO_CREW;
    const chart = normalizeChart(readJson("data/charts/carhartt_mens_coverall.json") as Chart);
    const people = simulateCrew(loadPopulation(), crew);
    const sized = sizePeople(people, chart);
    const choice = chooseOrder(people, sized, crew.max_skus);
    const byLine = oneSizeUpBySku(people, choice, crew.headcount);
    const r = summarize(crew, chart, [], loadPopulation()) as OkResult;

    const total = Object.values(byLine).reduce((a, b) => a + b, 0);
    expect(Math.abs(total - r.covered_one_size_up_expected)).toBeLessThan(0.3);
    for (const sku of Object.keys(byLine)) expect(r.order.map((o) => o.sku)).toContain(sku);
  });
});
