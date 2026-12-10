import type { OkResult } from "@/lib/engine/types";

/**
 * Helpers for the editable order. Which SKUs are stocked decides coverage, so adding or
 * removing a size is rescored by the engine (/api/rescore). Quantity changes only add or drop
 * spare units: they don't change who is covered. Nothing here computes a coverage number.
 */

export type OrderLine = { sku: string; quantity: number };
/** quantity the buyer typed, by SKU; missing = the engine's quantity */
export type QtyOverrides = Record<string, number>;

export const skusOf = (r: OkResult) => r.order.map((o) => o.sku);

export const withSku = (skus: string[], sku: string) => (skus.includes(sku) ? skus : [...skus, sku]);
export const withoutSku = (skus: string[], sku: string) => skus.filter((s) => s !== sku);

/** The order as it will be sent: the engine's lines, with the buyer's quantities where set. */
export function effectiveOrder(r: OkResult, overrides: QtyOverrides): OrderLine[] {
  return r.order.map((o) => ({ sku: o.sku, quantity: overrides[o.sku] ?? o.quantity }));
}

export const unitsOf = (lines: OrderLine[]) => lines.reduce((a, o) => a + o.quantity, 0);

/** Clamp a quantity change: at least 1 (use remove to drop a line), at most 999. */
export const stepQty = (q: number, delta: number) => Math.min(999, Math.max(1, q + delta));

/** Keep only the overrides for SKUs still in the order (after a rescore). */
export function keepOverrides(r: OkResult, overrides: QtyOverrides): QtyOverrides {
  const skus = new Set(skusOf(r));
  return Object.fromEntries(Object.entries(overrides).filter(([s]) => skus.has(s)));
}

/** True when the order differs from CrewFit's pick: other SKUs, or other quantities. */
export function isEdited(recommended: OkResult, current: OkResult, overrides: QtyOverrides): boolean {
  const a = [...skusOf(recommended)].sort().join("\n");
  const b = [...skusOf(current)].sort().join("\n");
  if (a !== b) return true;
  return effectiveOrder(current, overrides).some((o, i) => o.quantity !== current.order[i].quantity);
}
