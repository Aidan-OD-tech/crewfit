import { pyRound } from "./numeric";

/**
 * Largest-remainder rounding so integer quantities add up to `total` (spec §5.4).
 * Ties on the remainder go to the earlier item (stable sort).
 */
export function roundToTotal(values: number[], total: number): number[] {
  const base = values.map((v) => Math.floor(v));
  const short = pyRound(total) - base.reduce((a, b) => a + b, 0);
  const order = values.map((v, i) => ({ i, rem: v - base[i] })).sort((a, b) => b.rem - a.rem);
  for (const { i } of order.slice(0, Math.max(short, 0))) base[i] += 1;
  return base;
}
