import type { OkResult } from "@/lib/engine/types";

/**
 * The suggested order as plain text a buyer can paste into an email or a spreadsheet.
 * It only re-formats the engine's order lines; nothing here computes a quantity.
 */

/** "Carhartt men's coverall", or both names for a mixed order */
const productLine = (r: OkResult) => (r.charts?.length ? r.charts.map((c) => c.name).join(" + ") : r.chart);

/** For an email or a message to a supplier: one line per SKU, then the total. */
export function orderAsText(r: OkResult): string {
  const lines = [
    `Order: ${productLine(r)}`,
    "",
    ...r.order.map((o) => `${o.quantity} x ${o.sku}`),
    "",
    `Total: ${r.units_ordered} units`,
  ];
  return lines.join("\n");
}

/** For a spreadsheet: tab-separated, with a header row. In a mixed order the product is the chart each SKU is from. */
export function orderAsTsv(r: OkResult): string {
  const rows = r.order.map((o) => {
    const c = r.charts?.find((ch) => o.sku.startsWith(`${ch.label} `));
    const product = c ? c.name : r.chart;
    const size = c ? o.sku.slice(c.label.length + 1) : o.sku;
    return [product, size, String(o.quantity)].join("\t");
  });
  return ["Product\tSize\tQuantity", ...rows].join("\n");
}
