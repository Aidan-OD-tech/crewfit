import { feetInches } from "@/lib/engine/facts";
import type { Crew } from "@/lib/engine/types";

/**
 * Display helpers for the page. They only format numbers the engine already computed;
 * nothing here calculates a count, share or quantity.
 */

/** an expected count with one decimal: 8 → "8.0", 19.3 → "19.3" */
export const one = (x: number) => x.toFixed(1);

/** a whole-number display of an expected count: 19.3 → "19" */
export const whole = (x: number) => String(Math.round(x));

/** a percentage the engine computed: 55.2 → "55%" */
export const pct = (x: number | null) => (x === null ? "—" : `${Math.round(x)}%`);

/** inches as feet and inches: 63 → 5'3" */
export const height = feetInches;

// ---------- crew form ----------

export type CrewField = keyof Crew;
export type CrewDraft = Record<CrewField, string>;
export type CrewErrors = Partial<Record<CrewField | "ages", string>>;

export const DEMO_CREW: Crew = { headcount: 35, pct_women: 60, age_min: 22, age_max: 55, max_skus: 5 };

export const toDraft = (c: Crew): CrewDraft => ({
  headcount: String(c.headcount),
  pct_women: String(c.pct_women),
  age_min: String(c.age_min),
  age_max: String(c.age_max),
  max_skus: String(c.max_skus),
});

const asWhole = (s: string): number | null => (/^\s*\d+\s*$/.test(s) ? Number(s) : null);

/** Inline field messages, same rules as the engine's crew check (spec §2). */
export function checkCrew(d: CrewDraft): { crew: Crew | null; errors: CrewErrors } {
  const errors: CrewErrors = {};
  const n = {
    headcount: asWhole(d.headcount),
    pct_women: asWhole(d.pct_women),
    age_min: asWhole(d.age_min),
    age_max: asWhole(d.age_max),
    max_skus: asWhole(d.max_skus),
  };
  if (n.headcount === null) errors.headcount = "Enter a whole number of people.";
  else if (n.headcount < 5) errors.headcount = "At least 5 people. For fewer, size each person individually.";
  else if (n.headcount > 500) errors.headcount = "At most 500 people.";

  if (n.pct_women === null) errors.pct_women = "Enter a whole percentage.";
  else if (n.pct_women > 100) errors.pct_women = "Between 0% and 100%.";

  if (n.age_min === null) errors.age_min = "Enter a whole number.";
  else if (n.age_min < 18 || n.age_min > 65) errors.age_min = "Ages 18 to 65.";
  if (n.age_max === null) errors.age_max = "Enter a whole number.";
  else if (n.age_max < 18 || n.age_max > 65) errors.age_max = "Ages 18 to 65.";
  if (!errors.age_min && !errors.age_max && n.age_min! > n.age_max!) {
    errors.ages = "The youngest age can't be above the oldest.";
  }

  if (n.max_skus === null) errors.max_skus = "Enter a whole number.";
  else if (n.max_skus < 1 || n.max_skus > 10) errors.max_skus = "Between 1 and 10 SKUs.";

  const ok = Object.keys(errors).length === 0;
  return { crew: ok ? (n as Crew) : null, errors };
}

// ---------- pipeline stages ----------

/** what the running state shows (docs/design.md: Running) */
export const RUNNING_STEPS = [
  "Reading chart",
  "Checking chart",
  "Simulating crew",
  "Sizing everyone",
  "Choosing the order",
  "Writing summary",
] as const;

export const STAGE_LABELS: Record<string, string> = {
  parse_chart: "Read chart",
  normalize: "Converted units",
  validate_chart: "Checked chart",
  repair_parse: "Re-read chart",
  simulate: "Simulated crew",
  size: "Sized everyone",
  order: "Chose the order",
  summarize: "Summed up the result",
  explain: "Wrote summary",
  fill_and_check: "Checked the summary's numbers",
};

/** chart dim names as people say them */
export const DIM_LABELS: Record<string, string> = {
  chest: "Chest",
  waist: "Waist",
  hip: "Hip",
  thigh: "Thigh",
  inseam: "Inseam",
  stature: "Height",
  weight: "Weight",
};

export const dimLabel = (d: string) => DIM_LABELS[d] ?? d.replace(/_/g, " ");
