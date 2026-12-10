import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { OkResult } from "@/lib/engine/types";
import { orderAsText, orderAsTsv } from "@/lib/ui/order-text";

const ROOT = path.resolve(__dirname, "..");
const fixture = (name: string) =>
  JSON.parse(readFileSync(path.join(ROOT, `data/fixtures/crews/expected/${name}.json`), "utf8")) as OkResult;

describe("copy order text", () => {
  const r = fixture("01_demo_mixed_crew_mens_coverall");

  it("lists every order line with the engine's quantities and total", () => {
    const text = orderAsText(r);
    expect(text.split("\n")[0]).toBe(`Order: ${r.chart}`);
    for (const o of r.order) expect(text).toContain(`${o.quantity} x ${o.sku}`);
    expect(text).toContain(`Total: ${r.units_ordered} units`);
    // nothing computed here: the line quantities add up to the engine's total
    expect(r.order.reduce((a, o) => a + o.quantity, 0)).toBe(r.units_ordered);
  });

  it("gives a tab-separated table with a header row", () => {
    const rows = orderAsTsv(r).split("\n").map((l) => l.split("\t"));
    expect(rows[0]).toEqual(["Product", "Size", "Quantity"]);
    expect(rows.slice(1)).toEqual(r.order.map((o) => [r.chart, o.sku, String(o.quantity)]));
  });

  it("names both products in a mixed order and splits each SKU by chart", () => {
    const m = fixture("19_mixed_mens_womens_coverall");
    expect(orderAsText(m).split("\n")[0]).toBe(`Order: ${m.charts!.map((c) => c.name).join(" + ")}`);
    const rows = orderAsTsv(m).split("\n").slice(1).map((l) => l.split("\t"));
    expect(rows).toHaveLength(m.order.length);
    for (const [product, size, qty] of rows) {
      const ch = m.charts!.find((c) => c.name === product)!;
      expect(ch).toBeTruthy();
      expect(m.order).toContainEqual({ sku: `${ch.label} ${size}`, quantity: Number(qty) });
    }
  });
});
