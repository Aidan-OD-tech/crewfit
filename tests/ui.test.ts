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
import { nextStepText } from "@/lib/llm/fill";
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
  it("asks for a shorter length on the demo case", () => {
    const r = readJson("data/fixtures/crews/expected/01_demo_mixed_crew_mens_coverall.json") as OkResult;
    expect(nextStepText(r.facts)).toBe(`Before ordering, ask the supplier whether a length below 5'3" exists.`);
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
