import { IN, LB_PER_KG, PLAUSIBLE_IN, isSupportedDim } from "./constants";
import { formatG, pyListRepr, pyRound } from "./numeric";
import type { Chart, ChartProblem, NormalizedChart, ProblemKind, Range } from "./types";

/**
 * Spec §4 normalize: body dims cm → in, weight kg → lb, rounded to 0.01 so a cm chart and
 * its inch original give identical results. Height bands are already inches.
 */
export function normalizeChart(chart: Chart): NormalizedChart {
  const c = JSON.parse(JSON.stringify(chart)) as Chart;
  if (c.unrecognized === undefined) c.unrecognized = [];
  if (c.lengths_height_in === undefined) c.lengths_height_in = null;
  const f = c.units === "cm" ? IN : 1.0;
  const dims = c.dims ?? {};
  for (const d of Object.keys(dims)) {
    const g = d === "weight" ? (c.weight_units === "kg" ? LB_PER_KG : 1.0) : 1 / f;
    dims[d] = dims[d].map(([lo, hi]) => [pyRound(lo * g, 2), pyRound(hi * g, 2)] as Range);
  }
  c.units = "in";
  if ("weight" in dims) c.weight_units = "lb";
  return c as NormalizedChart;
}

/**
 * Spec §4 validate. `repairable` problems allow one parse retry; `reject` stops now.
 * Warnings list the measurements that won't be checked.
 */
export function validateChart(c: NormalizedChart): { problems: ChartProblem[]; warnings: string[] } {
  const problems: ChartProblem[] = [];
  const warnings: string[] = [];
  const bad = (code: string, kind: ProblemKind, message: string) => problems.push({ code, kind, message });

  // nothing measured at all (no dims, nothing unrecognized): no size table was found.
  // Checked first so text without a table reads as "couldn't read", not as a wrong-kind chart.
  if (Object.keys(c.dims ?? {}).length === 0 && (c.unrecognized ?? []).length === 0) {
    bad("no_table", "repairable", "No size table found: the text has no body measurements.");
    return { problems, warnings };
  }
  if (c.measure === "garment") {
    bad(
      "garment_chart",
      "reject",
      "This looks like a garment chart (the item measured, e.g. laid flat), " +
        "not a body-size chart. Paste the chart for the wearer's body measurements.",
    );
    return { problems, warnings };
  }
  if (c.measure !== "body") {
    bad(
      "unclear_chart",
      "reject",
      "Couldn't tell whether this chart describes the wearer's body or the garment. " +
        "Paste the vendor's body-size chart.",
    );
    return { problems, warnings };
  }

  const dims = c.dims ?? {};
  const stray = Object.keys(dims).filter((d) => !isSupportedDim(d));
  if (stray.length) {
    bad("unsupported_in_dims", "repairable", `Unsupported measurements were put in dims: ${pyListRepr(stray)}`);
  }
  const used = Object.entries(dims).filter(([d]) => isSupportedDim(d));
  if (!used.length) {
    const names = c.unrecognized?.length ? c.unrecognized : stray;
    bad(
      "no_supported_dims",
      "reject",
      `This chart sizes by ${names.join(", ")}. CrewFit can't estimate ` +
        "those measurements from the data it uses, so it won't guess.",
    );
    return { problems, warnings };
  }

  const sizes = c.sizes ?? [];
  const k = sizes.length;
  if (k === 0) {
    bad("no_sizes", "repairable", "No sizes found");
    return { problems, warnings };
  }
  if (new Set(sizes).size !== k) bad("duplicate_sizes", "repairable", "Size labels repeat");

  for (const [d, r] of used) {
    if (r.length !== k) {
      bad("shape", "repairable", `${d}: ${r.length} ranges for ${k} sizes`);
      continue;
    }
    if (r.some(([lo, hi]) => lo > hi)) bad("range_order", "repairable", `${d}: a range has low > high`);
    let decreasing = false;
    for (let i = 0; i < k - 1; i++) {
      if (r[i + 1][0] < r[i][0] || r[i + 1][1] < r[i][1]) decreasing = true;
    }
    if (decreasing) bad("not_increasing", "repairable", `${d}: ranges decrease across sizes`);
    if (d in PLAUSIBLE_IN) {
      const [loOk, hiOk] = PLAUSIBLE_IN[d];
      const his = r.map(([, hi]) => hi);
      const mn = Math.min(...his);
      const mx = Math.max(...his);
      if (mn < loOk || mx > hiOk) {
        bad(
          "implausible",
          "reject",
          `The ${d} values (${formatG(mn)}-${formatG(mx)} in) aren't plausible ` +
            "body measurements. This may be a garment chart or a misread table; please check it.",
        );
      }
    }
  }

  const L = c.lengths_height_in;
  if (L && Object.keys(L).length) {
    const bands = Object.values(L);
    let disordered = bands.some(([lo, hi]) => lo > hi);
    for (let i = 0; i < bands.length - 1; i++) if (bands[i + 1][1] < bands[i][1]) disordered = true;
    if (disordered) bad("length_order", "repairable", "Length options must be listed shortest to tallest");
    if (Math.min(...bands.map(([lo]) => lo)) < 48 || Math.max(...bands.map(([, hi]) => hi)) > 84) {
      bad("implausible_height", "reject", "The height ranges for the length options aren't plausible.");
    }
  }

  for (const d of c.unrecognized ?? []) warnings.push(`not checked: ${d}`);
  return { problems, warnings };
}

/** The dims the engine sizes on, in chart order. */
export function usedDims(c: NormalizedChart): [string, Range[]][] {
  return Object.entries(c.dims).filter(([d]) => isSupportedDim(d));
}
