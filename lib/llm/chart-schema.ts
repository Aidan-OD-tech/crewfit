import { SUPPORTED_DIMS } from "@/lib/engine/constants";
import type { Chart, ChartProblem, Range } from "@/lib/engine/types";

/**
 * The parser's wire format. Strict structured outputs can't express free-form keys, so each
 * supported dim is its own nullable field and length options are a list. `wireToChart`
 * turns this into the spec §3 chart JSON. The parser still only transcribes: no conversion.
 */
export interface WireRange {
  lo: number;
  hi: number;
}

export interface WireChart {
  name: string;
  units: "in" | "cm";
  weight_units: "lb" | "kg" | null;
  measure: "body" | "garment" | "unclear";
  sizes: string[];
  dims: Record<(typeof SUPPORTED_DIMS)[number], WireRange[] | null>;
  lengths: { name: string; lo_in: number; hi_in: number }[];
  rules: string[];
  unrecognized: string[];
  parse_notes: string;
}

const range = {
  type: "object",
  properties: { lo: { type: "number" }, hi: { type: "number" } },
  required: ["lo", "hi"],
  additionalProperties: false,
};

const dimField = { anyOf: [{ type: "array", items: range }, { type: "null" }] };

/** JSON schema for OpenAI structured outputs (strict). */
export const CHART_JSON_SCHEMA = {
  type: "object",
  properties: {
    name: { type: "string" },
    units: { type: "string", enum: ["in", "cm"] },
    weight_units: { anyOf: [{ type: "string", enum: ["lb", "kg"] }, { type: "null" }] },
    measure: { type: "string", enum: ["body", "garment", "unclear"] },
    sizes: { type: "array", items: { type: "string" } },
    dims: {
      type: "object",
      properties: Object.fromEntries(SUPPORTED_DIMS.map((d) => [d, dimField])),
      required: [...SUPPORTED_DIMS],
      additionalProperties: false,
    },
    lengths: {
      type: "array",
      items: {
        type: "object",
        properties: { name: { type: "string" }, lo_in: { type: "number" }, hi_in: { type: "number" } },
        required: ["name", "lo_in", "hi_in"],
        additionalProperties: false,
      },
    },
    rules: { type: "array", items: { type: "string" } },
    unrecognized: { type: "array", items: { type: "string" } },
    parse_notes: { type: "string" },
  },
  required: [
    "name",
    "units",
    "weight_units",
    "measure",
    "sizes",
    "dims",
    "lengths",
    "rules",
    "unrecognized",
    "parse_notes",
  ],
  additionalProperties: false,
} as const;

const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
const isStrArray = (x: unknown): x is string[] => Array.isArray(x) && x.every((s) => typeof s === "string");
const isRangeArray = (x: unknown) =>
  Array.isArray(x) &&
  x.every((r) => r && typeof r === "object" && isNum((r as WireRange).lo) && isNum((r as WireRange).hi));

/**
 * Spec §4 first check, "JSON doesn't match the schema" (repairable). Strict mode should
 * guarantee the shape, but a refusal, truncation or a non-strict model can still break it.
 */
export function checkWireShape(x: unknown): ChartProblem[] {
  const out: ChartProblem[] = [];
  const bad = (message: string) => out.push({ code: "schema", kind: "repairable", message });
  if (!x || typeof x !== "object" || Array.isArray(x)) {
    bad("The parser output is not a JSON object");
    return out;
  }
  const w = x as Record<string, unknown>;
  if (typeof w.name !== "string") bad("name must be a string");
  if (w.units !== "in" && w.units !== "cm") bad("units must be 'in' or 'cm'");
  if (!(w.weight_units === null || w.weight_units === "lb" || w.weight_units === "kg")) {
    bad("weight_units must be 'lb', 'kg' or null");
  }
  if (!["body", "garment", "unclear"].includes(w.measure as string)) bad("measure must be body, garment or unclear");
  if (!isStrArray(w.sizes)) bad("sizes must be a list of strings");
  if (!w.dims || typeof w.dims !== "object" || Array.isArray(w.dims)) {
    bad("dims must be an object");
  } else {
    for (const [d, v] of Object.entries(w.dims)) {
      if (v !== null && !isRangeArray(v)) bad(`dims.${d} must be a list of {lo, hi} or null`);
    }
  }
  if (
    !Array.isArray(w.lengths) ||
    !w.lengths.every(
      (l) => l && typeof l === "object" && typeof l.name === "string" && isNum(l.lo_in) && isNum(l.hi_in),
    )
  ) {
    bad("lengths must be a list of {name, lo_in, hi_in}");
  }
  if (!isStrArray(w.rules)) bad("rules must be a list of strings");
  if (!isStrArray(w.unrecognized)) bad("unrecognized must be a list of strings");
  if (typeof w.parse_notes !== "string") bad("parse_notes must be a string");
  return out;
}

/** Wire format → spec §3 chart JSON (not yet normalized). Pure reshaping, no unit changes. */
export function wireToChart(w: WireChart): Chart {
  const dims: Record<string, Range[]> = {};
  for (const [d, ranges] of Object.entries(w.dims)) {
    if (ranges) dims[d] = ranges.map(({ lo, hi }) => [lo, hi] as Range);
  }
  return {
    name: w.name,
    units: w.units,
    weight_units: w.weight_units,
    measure: w.measure,
    sizes: w.sizes,
    dims,
    lengths_height_in: w.lengths.length
      ? Object.fromEntries(w.lengths.map((l) => [l.name, [l.lo_in, l.hi_in] as Range]))
      : null,
    rules: w.rules,
    unrecognized: w.unrecognized,
    parse_notes: w.parse_notes,
  };
}
