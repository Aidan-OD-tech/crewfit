import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { Chart } from "@/lib/engine/types";
import type { WireChart } from "@/lib/llm/chart-schema";
import type { CompleteJson } from "@/lib/llm/client";
import { EXPLAIN_INSTRUCTIONS } from "@/lib/llm/explain";
import { nextStepText } from "@/lib/llm/fill";
import { nameWithCut } from "@/lib/engine/run";
import { runPipeline } from "@/lib/pipeline";

// The whole pipeline with fake model calls (offline). The real-key run is the deployed done-check.

const ROOT = path.resolve(__dirname, "..");
const DEMO = { headcount: 35, pct_women: 60, age_min: 22, age_max: 55, max_skus: 5 };
const readJson = (p: string) => JSON.parse(readFileSync(path.join(ROOT, p), "utf8"));

/** A structured chart as the parser would emit it. */
function toWire(c: Chart): WireChart {
  const dim = (d: string) => c.dims[d]?.map(([lo, hi]) => ({ lo, hi })) ?? null;
  return {
    name: c.name,
    units: c.units as "in" | "cm",
    weight_units: c.weight_units ?? null,
    measure: c.measure as WireChart["measure"],
    sizes: c.sizes,
    dims: {
      chest: dim("chest"),
      waist: dim("waist"),
      hip: dim("hip"),
      thigh: dim("thigh"),
      inseam: dim("inseam"),
      stature: dim("stature"),
      weight: dim("weight"),
    },
    lengths: Object.entries(c.lengths_height_in ?? {}).map(([name, [lo, hi]]) => ({ name, lo_in: lo, hi_in: hi })),
    rules: c.rules ?? [],
    unrecognized: c.unrecognized ?? [],
    parse_notes: "",
  };
}

const parseAs = (chartFile: string): CompleteJson => async () => JSON.stringify(toWire(readJson(`data/charts/${chartFile}`)));
const explainWith = (text: string): CompleteJson => async () => JSON.stringify({ text });
const noCall: CompleteJson = async () => {
  throw new Error("should not be called");
};

describe("runPipeline", () => {
  it("returns the demo order with the LLM explanation and a full stage trace", async () => {
    const res = await runPipeline(DEMO, "chart text", {
      parseComplete: parseAs("carhartt_mens_coverall.json"),
      explainComplete: explainWith("Order {order_skus}. It covers {covered_people} of {headcount} people."),
    });
    if (res.status !== "ok") throw new Error(res.status);
    const want = readJson("data/fixtures/crews/expected/01_demo_mixed_crew_mens_coverall.json");
    expect(res.result.order).toEqual(want.order);
    expect(res.result.facts).toEqual(want.facts);
    expect(res.explanation_source).toBe("llm");
    expect(res.explanation).toContain("It covers 19 of 35 people.");
    expect(res.stages.map((s) => s.stage)).toEqual([
      "parse_chart",
      "normalize",
      "validate_chart",
      "simulate",
      "size",
      "order",
      "summarize",
      "explain",
      "fill_and_check",
    ]);
    expect(res.stages.every((s) => s.status === "done")).toBe(true);
  });

  it("mixed order: reads both charts and matches the reference (fixture 19)", async () => {
    // the fake parser answers by chart text, so the two charts parse in parallel
    const parse: CompleteJson = async (req) =>
      JSON.stringify(
        toWire(readJson(`data/charts/${JSON.stringify(req).includes("WOMENS TEXT") ? "carhartt_womens_coverall" : "carhartt_mens_coverall"}.json`)),
      );
    const res = await runPipeline(DEMO, ["MENS TEXT", "WOMENS TEXT"], {
      parseComplete: parse,
      forceExplainFailure: true,
    });
    if (res.status !== "ok") throw new Error(res.status);
    const want = readJson("data/fixtures/crews/expected/19_mixed_mens_womens_coverall.json");
    expect(res.result.order).toEqual(want.order);
    expect(res.result.facts).toEqual(want.facts);
    expect(res.result.charts).toEqual(want.charts);
    expect(res.charts).toHaveLength(2);
    expect(res.stages.filter((s) => s.stage === "parse_chart")).toHaveLength(2);
  }, 30_000);

  it("mixed order: finds the women's cut in the text when the parser names it \"Pasted chart\"", async () => {
    const texts = ["data/fixtures/charts/carhartt_mens_coverall.txt", "data/fixtures/charts/carhartt_womens_coverall.txt"].map(
      (f) => readFileSync(path.join(ROOT, f), "utf8"),
    );
    const parse: CompleteJson = async (req) => {
      const womens = req.input.includes("WOMEN");
      const wire = toWire(readJson(`data/charts/carhartt_${womens ? "womens" : "mens"}_coverall.json`));
      return JSON.stringify({ ...wire, name: "Pasted chart" });
    };
    const res = await runPipeline(DEMO, texts, { parseComplete: parse, forceExplainFailure: true });
    if (res.status !== "ok") throw new Error(res.status);
    const want = readJson("data/fixtures/crews/expected/19_mixed_mens_womens_coverall.json");
    expect(res.result.order).toEqual(want.order);
    expect(res.result.charts?.map((c) => c.label)).toEqual(["Men's", "Women's"]);
    expect(res.result.order.every((o) => !o.sku.startsWith("Chart"))).toBe(true);
    // the product names are cleaned for display ("MEN'S COVERALLS SIZE GUIDE" → "Men's Coveralls")
    expect(res.result.charts?.map((c) => c.name)).toEqual(["Men's Coveralls", "Women's Coveralls"]);
    expect(res.result.chart).toBe("Men's Coveralls + Women's Coveralls");
  }, 30_000);

  it("nameWithCut keeps a parsed name that already says the cut, and leaves single words alone", () => {
    expect(nameWithCut("Carhartt women's coverall", "MEN'S")).toBe("Carhartt women's coverall");
    expect(nameWithCut("Pasted chart", "WOMEN'S COVERALLS SIZE GUIDE\nSize Chart")).toBe("WOMEN'S COVERALLS SIZE GUIDE");
    expect(nameWithCut("Acme coverall", "Size Chart\nS M L")).toBe("Acme coverall");
  });

  it("mixed order: a rejected second chart says which chart", async () => {
    const parse: CompleteJson = async (req) =>
      JSON.stringify(
        toWire(readJson(`data/charts/${JSON.stringify(req).includes("FLAT TEXT") ? "test_garment_flat_synthetic" : "carhartt_mens_coverall"}.json`)),
      );
    const res = await runPipeline(DEMO, ["MENS TEXT", "FLAT TEXT"], { parseComplete: parse, explainComplete: noCall });
    expect(res.status).toBe("rejected");
    if (res.status === "rejected") expect(res.chart_index).toBe(1);
  });

  it("falls back to the template when the draft has a number of its own", async () => {
    const res = await runPipeline(DEMO, "chart text", {
      parseComplete: parseAs("carhartt_mens_coverall.json"),
      explainComplete: explainWith("It covers 19 people."),
    });
    if (res.status !== "ok") throw new Error(res.status);
    expect(res.explanation_source).toBe("template");
    expect(res.explanation).toContain("about 19 of 35 people (55%)");
    expect(res.stages.at(-1)).toMatchObject({ stage: "fill_and_check", status: "failed" });
  });

  it("falls back to the template when the explain call errors or times out", async () => {
    for (const explainComplete of [noCall, (() => new Promise(() => {})) as CompleteJson]) {
      const res = await runPipeline(DEMO, "chart text", {
        parseComplete: parseAs("carhartt_mens_coverall.json"),
        explainComplete,
        explainTimeoutMs: 20,
      });
      if (res.status !== "ok") throw new Error(res.status);
      expect(res.explanation_source).toBe("template");
      expect(res.stages.find((s) => s.stage === "explain")?.status).toBe("failed");
      expect(res.stages.at(-1)).toMatchObject({ stage: "fill_and_check", status: "skipped" });
    }
  });

  it("can be told to skip the explain call (deployed done-check)", async () => {
    const res = await runPipeline(DEMO, "chart text", {
      parseComplete: parseAs("carhartt_mens_coverall.json"),
      explainComplete: noCall,
      forceExplainFailure: true,
    });
    if (res.status !== "ok") throw new Error(res.status);
    expect(res.explanation_source).toBe("template");
    expect(res.stages.find((s) => s.stage === "explain")?.status).toBe("skipped");
  });

  it("uses the template without an explain call when nothing is ordered", async () => {
    const tiny: Chart = {
      name: "One huge size",
      units: "in",
      measure: "body",
      sizes: ["6XL"],
      dims: { chest: [[66, 70]] },
      lengths_height_in: null,
      rules: [],
      unrecognized: [],
    };
    const res = await runPipeline(DEMO, "chart text", {
      parseComplete: async () => JSON.stringify(toWire(tiny)),
      explainComplete: noCall,
    });
    if (res.status !== "ok") throw new Error(res.status);
    expect(res.result.order).toEqual([]);
    expect(res.explanation_source).toBe("template");
    expect(res.explanation).toMatch(/^No size on this chart covers enough of the crew to order\./);
    expect(res.stages.find((s) => s.stage === "explain")).toMatchObject({ status: "skipped" });
    expect(res.stages.at(-1)).toMatchObject({ stage: "fill_and_check", status: "skipped" });
  });

  it("stops at a garment chart without calling the engine or the explainer", async () => {
    const res = await runPipeline(DEMO, "chart text", {
      parseComplete: parseAs("test_garment_flat_synthetic.json"),
      explainComplete: noCall,
    });
    expect(res.status).toBe("rejected");
    if (res.status !== "rejected") return;
    expect(res.reason_code).toBe("garment_chart");
    expect(res.stages.map((s) => s.stage)).toEqual(["parse_chart", "normalize", "validate_chart"]);
  });

  it("checks the crew before any model call", async () => {
    const res = await runPipeline({ ...DEMO, headcount: 3 }, "chart text", { parseComplete: noCall });
    expect(res.status).toBe("invalid_input");
  });

  it("reports an API failure while parsing as an error, without details", async () => {
    const res = await runPipeline(DEMO, "chart text", { parseComplete: noCall });
    expect(res).toMatchObject({ status: "error", message: "Couldn't reach the chart reader. Please try again." });
  });
});

describe("the summary's next step comes from the Next step box", () => {
  const LLM_TEXT = "Order {order_skus}. It covers {covered_people} of {headcount} people.";
  const cases = [
    { name: "01_demo_mixed_crew_mens_coverall", step: `Before ordering, ask the supplier whether a length below 5'3" exists.` },
    { name: "07_demo_mixed_crew_womens_coverall", step: "Before ordering, ask the supplier whether sizes above 2XL exist." },
    { name: "04_all_men_mens_coverall", step: "If you can add one more SKU, 4XL · Regular helps most." },
    { name: "16_small_all_men_no_next_step", step: null },
  ];

  for (const { name, step } of cases) {
    for (const source of ["llm", "template"] as const) {
      it(`${name} (${source} summary): ${step ? "last sentence matches the box" : "no next step"}`, async () => {
        const fixture = readJson(`data/fixtures/crews/${name}.json`);
        const res = await runPipeline(fixture.crew, "chart text", {
          parseComplete: parseAs(path.basename(fixture.chart_file)),
          explainComplete: source === "llm" ? explainWith(LLM_TEXT) : noCall,
          forceExplainFailure: source === "template",
        });
        if (res.status !== "ok") throw new Error(res.status);
        expect(res.explanation_source).toBe(source);
        const box = nextStepText(res.result);
        expect(box).toBe(step);
        if (step) {
          expect(res.explanation.endsWith(` ${step}`)).toBe(true);
          // said once, not twice
          expect(res.explanation.split(step)).toHaveLength(2);
        } else {
          expect(res.explanation).not.toMatch(/ask the supplier|add one more SKU/);
          if (source === "llm") expect(res.explanation).toMatch(/It covers \d+ of 5 people\.$/);
        }
      });
    }
  }

  it("the explain prompt asks for no next step and hides the add-next facts", async () => {
    expect(EXPLAIN_INSTRUCTIONS).toMatch(/Do NOT write a next step/);
    expect(EXPLAIN_INSTRUCTIONS).not.toMatch(/best_add_sku|shortest_length_starts/);
    let seen = "";
    const fixture = readJson("data/fixtures/crews/04_all_men_mens_coverall.json");
    await runPipeline(fixture.crew, "chart text", {
      parseComplete: parseAs("carhartt_mens_coverall.json"),
      explainComplete: async (req) => {
        seen = req.input;
        return JSON.stringify({ text: "Order {order_skus}." });
      },
    });
    expect(seen).toContain("order_skus");
    expect(seen).not.toContain("best_add_");
  });
});
