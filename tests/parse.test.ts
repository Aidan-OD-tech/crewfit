import { existsSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadPopulation, normalizeChart, runEngine, type Chart, type NormalizedChart } from "@/lib/engine";
import { readChart } from "@/lib/llm/read-chart";

// Real-key parser tests (docs/build-plan.md Phase 2). They call OpenAI, so they run only
// when OPENAI_API_KEY and OPENAI_MODEL are set (e.g. in .env.local). A skipped run doesn't
// count: run once with the real key and record the result in docs/progress.md.

const ROOT = path.resolve(__dirname, "..");
// Next's loader skips .env.local when NODE_ENV=test (Vitest sets it), so load it directly.
const ENV_FILE = path.join(ROOT, ".env.local");
if (existsSync(ENV_FILE)) process.loadEnvFile(ENV_FILE);
const HAS_KEY = Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_MODEL);

const text = (name: string) => readFileSync(path.join(ROOT, "data/fixtures/charts", `${name}.txt`), "utf8");
const ref = (name: string) =>
  normalizeChart(JSON.parse(readFileSync(path.join(ROOT, "data/charts", `${name}.json`), "utf8")) as Chart);
const canon = (s: string) => s.toLowerCase().replace(/_/g, " ").trim();

async function parseOk(name: string): Promise<NormalizedChart> {
  const r = await readChart(text(name));
  if (r.status !== "ok") throw new Error(`${name}: ${r.status} ${JSON.stringify(r)}`);
  return r.chart;
}

function expectSameChart(got: NormalizedChart, want: NormalizedChart) {
  expect(got.sizes).toEqual(want.sizes);
  expect(Object.keys(got.dims).sort()).toEqual(Object.keys(want.dims).sort());
  for (const [d, ranges] of Object.entries(want.dims)) {
    ranges.forEach(([lo, hi], i) => {
      expect(Math.abs(got.dims[d][i][0] - lo), `${d}[${i}].lo`).toBeLessThanOrEqual(0.01);
      expect(Math.abs(got.dims[d][i][1] - hi), `${d}[${i}].hi`).toBeLessThanOrEqual(0.01);
    });
  }
  expect(got.lengths_height_in).toEqual(want.lengths_height_in);
  expect(got.unrecognized.map(canon).sort()).toEqual(want.unrecognized.map(canon).sort());
}

describe.skipIf(!HAS_KEY)("chart parsing with the real model", { timeout: 120_000 }, () => {
  it("Carhartt men's text → reference JSON", async () => {
    expectSameChart(await parseOk("carhartt_mens_coverall"), ref("carhartt_mens_coverall"));
  });

  it("Carhartt women's text → reference JSON", async () => {
    expectSameChart(await parseOk("carhartt_womens_coverall"), ref("carhartt_womens_coverall"));
  });

  it("women's cm text → reference JSON", async () => {
    expectSameChart(await parseOk("carhartt_womens_coverall_cm"), ref("carhartt_womens_coverall_cm"));
  });

  it("inseam column → inseam in dims", async () => {
    expectSameChart(await parseOk("test_partial_inseam_synthetic"), ref("test_partial_inseam_synthetic"));
  });

  it("partial chart lists sleeve as unrecognized", async () => {
    expectSameChart(await parseOk("test_partial_sleeve_synthetic"), ref("test_partial_sleeve_synthetic"));
  });

  it("garment text → rejected as garment", async () => {
    const r = await readChart(text("test_garment_flat_synthetic"));
    expect(r.status).toBe("rejected");
    if (r.status === "rejected") expect(r.reason_code).toBe("garment_chart");
  });

  it("text with no size table → unreadable (no_table), not a wrong-kind reject", async () => {
    const r = await readChart(text("test_no_table_synthetic"));
    expect(r.status).toBe("unreadable");
    if (r.status === "unreadable") expect(r.problems.map((p) => p.code)).toContain("no_table");
  });

  it("glove text → no supported dims, hand circumference unrecognized", async () => {
    const r = await readChart(text("test_glove_synthetic"));
    expect(r.status).toBe("rejected");
    if (r.status === "rejected") {
      expect(r.reason_code).toBe("no_supported_dims");
      expect(Object.keys(r.chart.dims)).toEqual([]);
      expect(r.chart.unrecognized.map(canon)).toContain("hand circumference");
    }
  });

  it("women's text, cm text and structured chart reach the same engine result", async () => {
    const pop = loadPopulation(path.join(ROOT, "data/bridged_adults.csv"));
    const crew = { headcount: 35, pct_women: 60, age_min: 22, age_max: 55, max_skus: 5 };
    const run = (c: Chart) => {
      const r = runEngine(crew, c, pop);
      return { ...r, chart: undefined };
    };
    const structured = run(JSON.parse(readFileSync(path.join(ROOT, "data/charts/carhartt_womens_coverall.json"), "utf8")));
    expect(structured.status).toBe("ok");
    expect(run(await parseOk("carhartt_womens_coverall"))).toEqual(structured);
    expect(run(await parseOk("carhartt_womens_coverall_cm"))).toEqual(structured);
  });
});

it("real-key parser tests are skipped without OPENAI_API_KEY / OPENAI_MODEL", () => {
  if (!HAS_KEY) console.warn("parse.test.ts: skipped (no OPENAI_API_KEY / OPENAI_MODEL). Phase 2 isn't done until these pass.");
  expect(true).toBe(true);
});
