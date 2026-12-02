import { pyRound } from "./numeric";
import type { OrderChoice } from "./order";
import type { SimulatedCrew } from "./types";

/**
 * Expected people per ordered SKU who get it as their one-size-up fit (they wear one size
 * larger than their exact size). Drives the order table's "includes one size up" tag.
 * Not part of the reference result (scripts/reference_engine.py); it only re-reads the
 * assignment the order step already made. SKUs with no one-size-up wearers are left out.
 */
export function oneSizeUpBySku(people: SimulatedCrew, choice: OrderChoice, headcount: number): Record<string, number> {
  const totals = new Map<string, number>();
  for (let i = 0; i < people.n; i++) {
    if (!choice.up[i]) continue;
    const sku = choice.assigned[i];
    totals.set(sku, (totals.get(sku) ?? 0) + people.crewW[i]);
  }
  const out: Record<string, number> = {};
  for (const [sku, w] of totals) out[sku] = pyRound(w * headcount, 1);
  return out;
}
