/** Shared engine types. Shapes follow docs/spec.md §3–5 and data/fixtures/crews/expected/*.json. */

export type Range = [number, number];

/** A chart as the parser outputs it (spec §3), before or after normalization. */
export interface Chart {
  name: string;
  units: "in" | "cm" | string;
  weight_units?: "lb" | "kg" | null;
  measure: "body" | "garment" | "unclear" | string;
  sizes: string[];
  dims: Record<string, Range[]>;
  lengths_height_in?: Record<string, Range> | null;
  rules?: string[];
  unrecognized?: string[];
  parse_notes?: string;
  [extra: string]: unknown;
}

/** A chart after normalizeChart: inches and pounds, defaults filled in. */
export interface NormalizedChart extends Chart {
  units: "in";
  unrecognized: string[];
  lengths_height_in: Record<string, Range> | null;
}

export interface Crew {
  headcount: number;
  pct_women: number;
  age_min: number;
  age_max: number;
  max_skus: number;
}

export type ProblemKind = "repairable" | "reject";

export interface ChartProblem {
  code: string;
  kind: ProblemKind;
  message: string;
}

/** Struct-of-arrays population (data/bridged_adults.csv). Units: cm, kg, years. */
export interface Population {
  n: number;
  columns: Record<string, Float64Array>;
}

/** The simulated crew: population rows in the age range with crew weights summing to 1. */
export interface SimulatedCrew {
  n: number;
  /** column values for the kept rows, in CSV order */
  columns: Record<string, Float64Array>;
  crewW: Float64Array;
  female: Uint8Array;
}

export interface SizedPeople {
  fitsChart: Uint8Array;
  looseSomewhere: Uint8Array;
  reason: string[];
  /** exact SKU ("L · Short"), "" when outside the chart */
  sku: string[];
  /** one size up in the same length, "" when none */
  skuUp: string[];
}

export type OrderMethod = "exhaustive" | "greedy";

export interface BySex<T = number | null> {
  women: T;
  men: T;
}

export interface OkResult {
  status: "ok";
  crew: Crew;
  chart: string;
  order: { sku: string; quantity: number }[];
  units_ordered: number;
  covered_expected: number;
  covered_exact_expected: number;
  covered_one_size_up_expected: number;
  covered_but_loose_somewhere_expected: number;
  covered_pct: { all: number } & BySex;
  covered_exact_pct: { all: number } & BySex;
  outside_order: {
    fits_chart_but_size_not_ordered: number;
    add_next: { sku: string; adds_covered_expected: number; adds_exact_expected: number }[];
    outside_chart_expected: number;
    outside_chart_by_reason: Record<string, number>;
    outside_chart_by_reason_and_sex: Record<string, BySex<number>>;
    outside_chart_pct: BySex;
  };
  confidence: {
    predicted_dims_used: string[];
    measured_dims_only: boolean;
    pct_crew_outside_army_range: number;
    simulated_people: number;
    not_checked: string[];
    order_method: OrderMethod;
    note: string;
  };
  warnings: string[];
  /** mixed order only: each chart's SKU label and name, in input order */
  charts?: { label: string; name: string }[];
  facts: Record<string, string>;
}

export interface RejectedResult {
  status: "rejected";
  reason_code: string;
  reason: string;
  problems: ChartProblem[];
  /** mixed order only: which chart (0-based) was rejected */
  chart_index?: number;
}

export interface InvalidInputResult {
  status: "invalid_input";
  errors: string[];
}

export type EngineResult = OkResult | RejectedResult | InvalidInputResult;
