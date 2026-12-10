import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadPopulation } from "@/lib/engine";
import { runEngine } from "@/lib/engine/run";
import type { Chart, Crew, OkResult } from "@/lib/engine/types";
import { normalizeChart } from "@/lib/engine/chart";
import { rescoreOrder } from "@/lib/rescore";
import { effectiveOrder, isEdited, keepOverrides, skusOf, stepQty, unitsOf, withSku, withoutSku } from "@/lib/ui/edit-order";
import { orderAsText } from "@/lib/ui/order-text";

const ROOT = path.resolve(__dirname, "..");
const readJson = (p: string) => JSON.parse(readFileSync(path.join(ROOT, p), "utf8"));
const DEMO: Crew = { headcount: 35, pct_women: 60, age_min: 22, age_max: 55, max_skus: 5 };
const pop = loadPopulation();
const chart = (f: string) => normalizeChart(readJson(`data/charts/${f}.json`) as Chart);

function rescore(crew: Crew, charts: ReturnType<typeof chart>[], skus: string[]): OkResult {
  const out = rescoreOrder(crew, charts, skus, pop);
  if (out.status !== "ok") throw new Error(out.errors.join("; "));
  return out.result;
}

describe("rescoring an edited order (engine only)", () => {
  const mens = chart("carhartt_mens_coverall");
  const reco = runEngine(DEMO, readJson("data/charts/carhartt_mens_coverall.json"), pop) as OkResult;

  it("the recommended SKUs give back the recommended result exactly", () => {
    const want = readJson("data/fixtures/crews/expected/01_demo_mixed_crew_mens_coverall.json");
    const got = rescore(DEMO, [mens], skusOf(reco));
    expect(got.order).toEqual(want.order);
    expect(got.facts).toEqual(want.facts);
    expect(got.covered_expected).toBe(want.covered_expected);
  });

  it("adding a suggested SKU adds what the suggestion said", () => {
    const add = reco.outside_order.add_next[0];
    const got = rescore(DEMO, [mens], withSku(skusOf(reco), add.sku));
    expect(got.order.map((o) => o.sku)).toContain(add.sku);
    expect(got.covered_expected).toBeCloseTo(reco.covered_expected + add.adds_covered_expected, 0);
    expect(got.covered_exact_expected).toBeCloseTo(reco.covered_exact_expected + add.adds_exact_expected, 0);
    // the sizes left out shrink by the same amount; nobody moves outside the chart
    expect(got.outside_order.outside_chart_expected).toBe(reco.outside_order.outside_chart_expected);
  });

  it("removing a SKU covers fewer people and frees its units", () => {
    const drop = reco.order[0].sku;
    const got = rescore(DEMO, [mens], withoutSku(skusOf(reco), drop));
    expect(got.order.map((o) => o.sku)).not.toContain(drop);
    expect(got.covered_expected).toBeLessThan(reco.covered_expected);
    expect(got.units_ordered).toBeLessThan(reco.units_ordered);
  });

  it("mixed order: the recommended SKUs give back fixture 19", () => {
    const want = readJson("data/fixtures/crews/expected/19_mixed_mens_womens_coverall.json");
    const charts = [mens, chart("carhartt_womens_coverall")];
    const got = rescore(DEMO, charts, want.order.map((o: { sku: string }) => o.sku));
    expect(got.order).toEqual(want.order);
    expect(got.facts).toEqual(want.facts);
  });

  it("refuses a bad crew or a chart that fails the checks", () => {
    expect(rescoreOrder({ ...DEMO, headcount: 2 }, [mens], [], pop).status).toBe("invalid_input");
    const flat = normalizeChart(readJson("data/charts/test_garment_flat_synthetic.json") as Chart);
    expect(rescoreOrder(DEMO, [flat], ["M"], pop).status).toBe("invalid_input");
  });
});

describe("order edits in the page", () => {
  const reco = readJson("data/fixtures/crews/expected/01_demo_mixed_crew_mens_coverall.json") as OkResult;

  it("quantity changes only touch units, and reset clears them", () => {
    const sku = reco.order[0].sku;
    const overrides = { [sku]: stepQty(reco.order[0].quantity, 2) };
    const lines = effectiveOrder(reco, overrides);
    expect(unitsOf(lines)).toBe(reco.units_ordered + 2);
    expect(isEdited(reco, reco, overrides)).toBe(true);
    expect(orderAsText(reco, lines)).toContain(`Total: ${reco.units_ordered + 2} units`);
    // reset = the recommended result with no overrides
    expect(isEdited(reco, reco, {})).toBe(false);
    expect(effectiveOrder(reco, {})).toEqual(reco.order);
  });

  it("a different set of SKUs counts as edited; quantities never go below 1", () => {
    const other = { ...reco, order: reco.order.slice(1) };
    expect(isEdited(reco, other, {})).toBe(true);
    expect(stepQty(1, -1)).toBe(1);
    expect(keepOverrides(other, { [reco.order[0].sku]: 9, [reco.order[1].sku]: 4 })).toEqual({ [reco.order[1].sku]: 4 });
  });
});
