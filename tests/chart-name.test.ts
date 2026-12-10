import { describe, expect, it } from "vitest";
import { cleanChartName } from "@/lib/chart-name";
import { chartLabel } from "@/lib/engine/run";
import type { Chart } from "@/lib/engine/types";

describe("cleanChartName (display only)", () => {
  it("turns a shouted title line into a product name", () => {
    expect(cleanChartName("MEN'S COVERALLS SIZE GUIDE")).toBe("Men's Coveralls");
    expect(cleanChartName("WOMEN'S COVERALLS SIZE GUIDE")).toBe("Women's Coveralls");
    expect(cleanChartName("UNISEX HI-VIS VEST SIZE CHART")).toBe("Unisex Hi-Vis Vest");
  });

  it("leaves normal names alone", () => {
    for (const n of ["Carhartt men's coverall", "CornerStone CSV407 Class 2 safety vest", "Carhartt women's coverall (cm)", "Big & tall coverall (synthetic)"]) {
      expect(cleanChartName(n)).toBe(n);
    }
  });

  it("keeps standards and size codes, and cleans a name with the title in brackets", () => {
    expect(cleanChartName("ANSI CLASS 2 VEST")).toBe("ANSI Class 2 Vest");
    expect(cleanChartName("Acme coverall (WOMEN'S SIZE GUIDE)")).toBe("Acme coverall (Women's)");
  });

  it("never returns an empty name", () => {
    expect(cleanChartName("SIZE GUIDE")).toBe("SIZE GUIDE");
    expect(cleanChartName("Pasted chart")).toBe("Pasted chart");
  });

  it("keeps the chart's cut, so mixed-order labels don't change", () => {
    for (const n of ["MEN'S COVERALLS SIZE GUIDE", "WOMEN'S COVERALLS SIZE GUIDE", "UNISEX COVERALL SIZE CHART", "Acme coverall (WOMEN'S SIZE GUIDE)"]) {
      expect(chartLabel({ name: cleanChartName(n) } as Chart, 0)).toBe(chartLabel({ name: n } as Chart, 0));
    }
  });
});
