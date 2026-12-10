import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { loadPopulation, runEngine, type Chart, type Crew } from "@/lib/engine";

// Every crew fixture must reproduce the Python reference engine's expected output
// (the engine must match the Python reference). Strings, booleans, keys and order are exact;
// numbers within ±0.1; integer fields (quantities, units, counts) exact.

const ROOT = path.resolve(__dirname, "..");
const CREWS = path.join(ROOT, "data/fixtures/crews");
const readJson = (p: string) => JSON.parse(readFileSync(p, "utf8"));

const EXACT_INT_KEYS = new Set(["quantity", "units_ordered", "simulated_people", "headcount"]);

/** Returns a list of mismatches between actual and expected. */
function diff(actual: unknown, expected: unknown, at = "$", key = ""): string[] {
  if (typeof expected === "number" && typeof actual === "number") {
    const tol = EXACT_INT_KEYS.has(key) ? 0 : 0.1 + 1e-9;
    return Math.abs(actual - expected) <= tol ? [] : [`${at}: ${actual} != ${expected}`];
  }
  if (Array.isArray(expected)) {
    if (!Array.isArray(actual) || actual.length !== expected.length) {
      return [`${at}: ${JSON.stringify(actual)} != ${JSON.stringify(expected)}`];
    }
    return expected.flatMap((e, i) => diff(actual[i], e, `${at}[${i}]`, key));
  }
  if (expected && typeof expected === "object") {
    if (!actual || typeof actual !== "object") return [`${at}: missing object`];
    const a = actual as Record<string, unknown>;
    const e = expected as Record<string, unknown>;
    const ka = Object.keys(a);
    const ke = Object.keys(e);
    const out: string[] = [];
    if (ka.join("|") !== ke.join("|")) out.push(`${at}: keys ${ka.join(",")} != ${ke.join(",")}`);
    for (const k of ke) out.push(...diff(a[k], e[k], `${at}.${k}`, k));
    return out;
  }
  return actual === expected ? [] : [`${at}: ${JSON.stringify(actual)} != ${JSON.stringify(expected)}`];
}

const cases = readdirSync(CREWS).filter((f) => f.endsWith(".json")).sort();

describe("engine matches the reference fixtures", () => {
  const pop = loadPopulation(path.join(ROOT, "data/bridged_adults.csv"));

  it("has all 20 fixtures", () => expect(cases).toHaveLength(20));

  for (const file of cases) {
    it(file, () => {
      const c = readJson(path.join(CREWS, file)) as { chart_file?: string; chart_files?: string[]; crew: Crew };
      // one chart, or several for a mixed order
      const chart = c.chart_files
        ? (c.chart_files.map((f) => readJson(path.join(ROOT, f))) as Chart[])
        : (readJson(path.join(ROOT, c.chart_file!)) as Chart);
      const expected = readJson(path.join(CREWS, "expected", file));
      const actual = runEngine(c.crew, chart, pop);
      expect(diff(actual, expected)).toEqual([]);
    }, 30_000); // mixed orders search ~65k SKU combinations exhaustively
  }

  it("cm chart gives the same result as its inch original (11 vs 03)", () => {
    const run = (f: string) => {
      const c = readJson(path.join(CREWS, f));
      const r = runEngine(c.crew, readJson(path.join(ROOT, c.chart_file)), pop);
      return { ...r, chart: undefined };
    };
    expect(run("11_all_women_womens_coverall_cm.json")).toEqual(run("03_all_women_womens_coverall.json"));
  });
});

describe("plausibility ceilings (spec §4: chest, hip, waist up to 90 in)", () => {
  const big = readJson(path.join(ROOT, "data/charts/test_big_tall_synthetic.json")) as Chart;
  const crew: Crew = { headcount: 50, pct_women: 20, age_min: 25, age_max: 60, max_skus: 4 };

  it("accepts a big-and-tall chart with waist up to 73 in", () => {
    expect(runEngine(crew, big, loadPopulation()).status).toBe("ok");
  });

  it("still rejects an upper bound above 90 in", () => {
    const waist = big.dims.waist.map(([lo, hi], i, all): [number, number] => [lo, i === all.length - 1 ? 91 : hi]);
    const r = runEngine(crew, { ...big, dims: { ...big.dims, waist } } as Chart, loadPopulation());
    expect(r.status).toBe("rejected");
    if (r.status === "rejected") expect(r.reason_code).toBe("implausible");
  });
});
