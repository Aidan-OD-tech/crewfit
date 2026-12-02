import { maskedSum } from "./numeric";
import type { Crew, Population, SimulatedCrew } from "./types";

/**
 * Spec §5.1. Keep population rows in the crew's age range and give them crew weights summing
 * to 1. Women and men are reweighted separately so the women's share matches the crew; survey
 * weights are kept within each sex. Rows with zero crew weight are dropped.
 */
export function simulateCrew(pop: Population, crew: Crew): SimulatedCrew {
  const { age, female, w } = pop.columns;
  const inAge: number[] = [];
  for (let i = 0; i < pop.n; i++) if (age[i] >= crew.age_min && age[i] <= crew.age_max) inAge.push(i);

  const wIn = Float64Array.from(inAge, (i) => w[i]);
  const femIn = inAge.map((i) => female[i]);
  const crewWIn = new Float64Array(inAge.length);
  const shareW = crew.pct_women / 100;
  for (const [fem, share] of [
    [1, shareW],
    [0, 1 - shareW],
  ] as const) {
    if (share <= 0) continue;
    const mask = femIn.map((f) => f === fem);
    const total = maskedSum(wIn, mask);
    for (let j = 0; j < inAge.length; j++) if (mask[j]) crewWIn[j] = (share * wIn[j]) / total;
  }

  const keep: number[] = [];
  for (let j = 0; j < inAge.length; j++) if (crewWIn[j] > 0) keep.push(j);
  const columns: Record<string, Float64Array> = {};
  for (const [name, col] of Object.entries(pop.columns)) {
    columns[name] = Float64Array.from(keep, (j) => col[inAge[j]]);
  }
  return {
    n: keep.length,
    columns,
    crewW: Float64Array.from(keep, (j) => crewWIn[j]),
    female: Uint8Array.from(keep, (j) => (femIn[j] === 1 ? 1 : 0)),
  };
}
