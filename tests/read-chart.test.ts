import { describe, expect, it } from "vitest";
import { CHART_JSON_SCHEMA, checkWireShape, wireToChart, type WireChart } from "@/lib/llm/chart-schema";
import type { CompleteJson } from "@/lib/llm/client";
import { readChart } from "@/lib/llm/read-chart";

// Offline tests of the parse → normalize → validate → repair-once flow, with a fake model.

const DIMS_NULL = { chest: null, waist: null, hip: null, thigh: null, inseam: null, stature: null, weight: null };

function wire(over: Partial<WireChart> = {}): WireChart {
  return {
    name: "Test chart",
    units: "in",
    weight_units: null,
    measure: "body",
    sizes: ["S", "M", "L"],
    dims: {
      ...DIMS_NULL,
      waist: [
        { lo: 28, hi: 30 },
        { lo: 32, hi: 34 },
        { lo: 36, hi: 38 },
      ],
    },
    lengths: [
      { name: "Short", lo_in: 63, hi_in: 67 },
      { name: "Regular", lo_in: 67, hi_in: 71 },
    ],
    rules: [],
    unrecognized: [],
    parse_notes: "",
    ...over,
  };
}

/** A fake model that returns the given outputs in turn and records its inputs. */
function fake(...outputs: (WireChart | string)[]) {
  const inputs: string[] = [];
  const complete: CompleteJson = async ({ input }) => {
    inputs.push(input);
    const o = outputs[inputs.length - 1];
    if (o === undefined) throw new Error("unexpected extra call");
    return typeof o === "string" ? o : JSON.stringify(o);
  };
  return { complete, inputs };
}

describe("wire format", () => {
  it("converts to the spec §3 chart shape", () => {
    const c = wireToChart(wire());
    expect(c.dims).toEqual({ waist: [[28, 30], [32, 34], [36, 38]] });
    expect(c.lengths_height_in).toEqual({ Short: [63, 67], Regular: [67, 71] });
    expect(wireToChart(wire({ lengths: [] })).lengths_height_in).toBeNull();
  });
  it("schema is strict: every property required, no extras", () => {
    expect(CHART_JSON_SCHEMA.additionalProperties).toBe(false);
    expect([...CHART_JSON_SCHEMA.required].sort()).toEqual(Object.keys(CHART_JSON_SCHEMA.properties).sort());
  });
  it("shape check catches broken output", () => {
    expect(checkWireShape(wire())).toEqual([]);
    expect(checkWireShape({ ...wire(), sizes: "S" }).map((p) => p.kind)).toEqual(["repairable"]);
    expect(checkWireShape(null)).toHaveLength(1);
  });
});

describe("readChart", () => {
  it("ok on the first try", async () => {
    const f = fake(wire());
    const r = await readChart("chart text", { complete: f.complete });
    expect(r.status).toBe("ok");
    expect(f.inputs).toHaveLength(1);
    expect(r.steps.map((s) => s.stage)).toEqual(["parse_chart", "normalize", "validate_chart"]);
  });

  it("normalizes cm before validating", async () => {
    const f = fake(
      wire({ units: "cm", dims: { ...DIMS_NULL, waist: [{ lo: 71.12, hi: 76.2 }, { lo: 81.28, hi: 86.36 }, { lo: 91.44, hi: 96.52 }] } }),
    );
    const r = await readChart("chart text", { complete: f.complete });
    expect(r.status).toBe("ok");
    if (r.status === "ok") expect(r.chart.dims.waist).toEqual([[28, 30], [32, 34], [36, 38]]);
  });

  it("repairable problem → one retry fed with the problems", async () => {
    const broken = wire({ dims: { ...DIMS_NULL, waist: [{ lo: 28, hi: 30 }, { lo: 26, hi: 27 }, { lo: 36, hi: 38 }] } });
    const f = fake(broken, wire());
    const r = await readChart("chart text", { complete: f.complete });
    expect(r.status).toBe("ok");
    expect(f.inputs).toHaveLength(2);
    expect(f.inputs[1]).toContain("waist: ranges decrease across sizes");
    expect(f.inputs[1]).toContain("Previous transcription");
    expect(r.steps.map((s) => s.stage)).toContain("repair_parse");
  });

  it("still broken after the retry → unreadable, no third call", async () => {
    const broken = wire({ sizes: ["S", "S", "L"] });
    const f = fake(broken, broken);
    const r = await readChart("chart text", { complete: f.complete });
    expect(r.status).toBe("unreadable");
    expect(f.inputs).toHaveLength(2);
    if (r.status === "unreadable") expect(r.problems.map((p) => p.code)).toEqual(["duplicate_sizes"]);
  });

  it("no table (nothing measured) → one retry, then unreadable, even if the measure is unclear", async () => {
    const empty = wire({ measure: "unclear", dims: DIMS_NULL, lengths: [], unrecognized: [] });
    const f = fake(empty, empty);
    const r = await readChart("chart text", { complete: f.complete });
    expect(r.status).toBe("unreadable");
    expect(f.inputs).toHaveLength(2);
    if (r.status === "unreadable") expect(r.problems.map((p) => p.code)).toEqual(["no_table"]);
  });

  it("invalid JSON → retry", async () => {
    const f = fake("not json", wire());
    expect((await readChart("chart text", { complete: f.complete })).status).toBe("ok");
    expect(f.inputs).toHaveLength(2);
  });

  it("garment chart → rejected immediately, no retry", async () => {
    const f = fake(wire({ measure: "garment" }));
    const r = await readChart("chart text", { complete: f.complete });
    expect(r.status).toBe("rejected");
    if (r.status === "rejected") expect(r.reason_code).toBe("garment_chart");
    expect(f.inputs).toHaveLength(1);
  });

  it("no supported dims → rejected naming the measurement", async () => {
    const f = fake(wire({ dims: DIMS_NULL, lengths: [], unrecognized: ["hand circumference"] }));
    const r = await readChart("chart text", { complete: f.complete });
    expect(r.status).toBe("rejected");
    if (r.status === "rejected") {
      expect(r.reason_code).toBe("no_supported_dims");
      expect(r.reason).toContain("hand circumference");
    }
  });

  it("implausible values → rejected even if other problems are repairable", async () => {
    const f = fake(wire({ sizes: ["S", "S", "L"], dims: { ...DIMS_NULL, chest: [{ lo: 20, hi: 20 }, { lo: 22, hi: 22 }, { lo: 24, hi: 24 }] } }));
    const r = await readChart("chart text", { complete: f.complete });
    expect(r.status).toBe("rejected");
    if (r.status === "rejected") expect(r.reason_code).toBe("implausible");
    expect(f.inputs).toHaveLength(1);
  });

  it("empty text → unreadable without calling the model", async () => {
    const f = fake();
    const r = await readChart("   \n", { complete: f.complete });
    expect(r.status).toBe("unreadable");
    expect(f.inputs).toHaveLength(0);
  });

  it("API errors propagate", async () => {
    const complete: CompleteJson = async () => {
      throw new Error("network down");
    };
    await expect(readChart("chart text", { complete })).rejects.toThrow("network down");
  });
});
