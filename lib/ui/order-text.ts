import type { OkResult } from "@/lib/engine/types";

/**
 * The suggested order as plain text a buyer can paste into an email or a spreadsheet.
 * It only re-formats the order lines (the engine's, or the buyer's edited quantities); nothing here computes coverage.
 */

/** "Carhartt men's coverall", or both names for a mixed order */
const productLine = (r: OkResult) => (r.charts?.length ? r.charts.map((c) => c.name).join(" + ") : r.chart);

/** For an email or a message to a supplier: one line per SKU, then the total. */
export function orderAsText(r: OkResult, order: OkResult["order"] = r.order): string {
  const total = order === r.order ? r.units_ordered : order.reduce((a, o) => a + o.quantity, 0);
  const lines = [`Order: ${productLine(r)}`, "", ...order.map((o) => `${o.quantity} x ${o.sku}`), "", `Total: ${total} units`];
  return lines.join("\n");
}

/** For a spreadsheet: tab-separated, with a header row. In a mixed order the product is the chart each SKU is from. */
export function orderAsTsv(r: OkResult, order: OkResult["order"] = r.order): string {
  const rows = order.map((o) => {
    const c = r.charts?.find((ch) => o.sku.startsWith(`${ch.label} `));
    const product = c ? c.name : r.chart;
    const size = c ? o.sku.slice(c.label.length + 1) : o.sku;
    return [product, size, String(o.quantity)].join("\t");
  });
  return ["Product\tSize\tQuantity", ...rows].join("\n");
}
