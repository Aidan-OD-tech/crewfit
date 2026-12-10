import { readFileSync } from "node:fs";
import path from "node:path";
import type { Chart } from "@/lib/engine/types";
import type { CompleteJson } from "@/lib/llm/client";
import { runPipeline, type PipelineOptions, type PlanResponse } from "@/lib/pipeline";
import { runBaseline } from "./baseline";
import { ROOT, type BenchCase, type RawRow } from "./score";

/**
 * The systems under test.
 *  - crewfit:        the real app pipeline (lib/pipeline.ts) with the real model. Needs OPENAI_API_KEY.
 *  - baseline:       one plain prompt to the same model (lib/baseline.ts). Needs OPENAI_API_KEY.
 *  - crewfit-oracle: the same pipeline, but the parse step returns the hand-checked truth chart and
 *                    the explanation uses the template. Offline. It checks the scorer and isolates
 *                    the engine + guardrails from the LLM parse. Not a headline result.
 */
export type SystemName = "crewfit" | "baseline" | "crewfit-oracle";

const readText = (p: string) => readFileSync(path.join(ROOT, p), "utf8");
const readJson = (p: string) => JSON.parse(readFileSync(path.join(ROOT, p), "utf8"));

function fromPipeline(res: PlanResponse): Omit<RawRow, "case_id" | "category" | "system" | "repeat" | "ms"> {
  const stages = "stages" in res ? res.stages.map(({ stage, status, detail }) => ({ stage, status, detail })) : undefined;
  switch (res.status) {
    case "ok":
      return {
        outcome: "ok",
        order: res.result.order,
        claimed: {
          covered: res.result.covered_expected,
          exact: res.result.covered_exact_expected,
          one_size_up: res.result.covered_one_size_up_expected,
        },
        parsed_charts: res.charts ?? [res.chart],
        explanation: res.explanation,
        explanation_source: res.explanation_source,
        stages,
      };
    case "rejected":
      return {
        outcome: "refuse",
        reason_code: res.reason_code,
        reason: res.reason,
        order: [],
        claimed: null,
        parsed_charts: res.chart ? [res.chart] : undefined,
        stages,
      };
    case "unreadable":
      return {
        outcome: "refuse",
        reason_code: res.problems[0]?.code ?? "unreadable",
        reason: res.problems.map((p) => p.message).join(" "),
        order: [],
        claimed: null,
        stages,
      };
    case "invalid_input":
      return { outcome: "invalid_input", reason: res.errors.join("; "), order: [], claimed: null };
    case "error":
      return { outcome: "error", error: res.message, order: [], claimed: null, stages };
  }
}

/** The truth chart as the parser would emit it (same shape as tests/pipeline.test.ts). */
function toWire(c: Chart) {
  const dim = (d: string) => c.dims[d]?.map(([lo, hi]) => ({ lo, hi })) ?? null;
  return {
    name: c.name,
    units: c.units,
    weight_units: c.weight_units ?? null,
    measure: c.measure,
    sizes: c.sizes,
    dims: {
      chest: dim("chest"),
      waist: dim("waist"),
      hip: dim("hip"),
      thigh: dim("thigh"),
      inseam: dim("inseam"),
      stature: dim("stature"),
      weight: dim("weight"),
    },
    lengths: Object.entries(c.lengths_height_in ?? {}).map(([name, [lo, hi]]) => ({ name, lo_in: lo, hi_in: hi })),
    rules: c.rules ?? [],
    unrecognized: c.unrecognized ?? [],
    parse_notes: "",
  };
}

export async function runSystem(system: SystemName, c: BenchCase, repeat: number): Promise<RawRow> {
  const texts = c.chart_texts.map(readText);
  const base = { case_id: c.id, category: c.category, system, repeat };
  const t0 = Date.now();
  try {
    if (system === "baseline") {
      const { raw, parsed } = await runBaseline(c.crew, texts);
      const ms = Date.now() - t0;
      if (!parsed) return { ...base, ms, outcome: "error", error: "baseline output was not JSON", order: [], claimed: null, model_output: raw };
      const refused = parsed.decision === "refuse";
      return {
        ...base,
        ms,
        outcome: refused ? "refuse" : "ok",
        reason: refused ? parsed.refuse_reason : undefined,
        order: refused ? [] : parsed.order,
        claimed: refused
          ? null
          : { covered: parsed.covered_people, exact: parsed.covered_exact_people, one_size_up: parsed.covered_one_size_up_people },
        explanation: parsed.explanation,
        model_output: raw,
      };
    }
    const opts: PipelineOptions = {};
    if (system === "crewfit-oracle") {
      const truths = c.truth_charts.map(readJson);
      const parse: CompleteJson = async (req) => {
        const k = texts.findIndex((t) => req.input.includes(t));
        return JSON.stringify(toWire(truths[Math.max(0, k)]));
      };
      opts.parseComplete = parse;
      opts.forceExplainFailure = true;
    }
    const res = await runPipeline(c.crew, texts.length > 1 ? texts : texts[0], opts);
    return { ...base, ms: Date.now() - t0, ...fromPipeline(res) };
  } catch (err) {
    return { ...base, ms: Date.now() - t0, outcome: "error", error: (err as Error).message, order: [], claimed: null };
  }
}
