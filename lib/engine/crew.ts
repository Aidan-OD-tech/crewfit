import { MAX_HEADCOUNT, MIN_HEADCOUNT } from "./constants";
import type { Crew } from "./types";

const KEYS = ["headcount", "pct_women", "age_min", "age_max", "max_skus"] as const;

/** Crew-input validation (spec §2). Returns error messages; empty means valid. */
export function validateCrew(crew: Partial<Record<keyof Crew, unknown>>): string[] {
  const errs: string[] = [];
  for (const key of KEYS) {
    const v = crew[key];
    if (typeof v !== "number" || !Number.isInteger(v)) errs.push(`${key} must be a whole number`);
  }
  if (errs.length) return errs;
  const c = crew as Crew;
  if (!(MIN_HEADCOUNT <= c.headcount && c.headcount <= MAX_HEADCOUNT)) {
    errs.push(`headcount must be ${MIN_HEADCOUNT}-${MAX_HEADCOUNT}`);
  }
  if (!(0 <= c.pct_women && c.pct_women <= 100)) errs.push("pct_women must be 0-100");
  if (!(18 <= c.age_min && c.age_min <= c.age_max && c.age_max <= 65)) {
    errs.push("ages must be within 18-65 and min <= max");
  }
  if (!(1 <= c.max_skus && c.max_skus <= 10)) errs.push("max_skus must be 1-10");
  return errs;
}
