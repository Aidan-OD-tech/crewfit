import {
  buildSummary,
  chooseOrder,
  loadPopulation,
  oneSizeUpBySku,
  simulateCrew,
  validateCrew,
} from "@/lib/engine";
import { cleanChartName } from "@/lib/chart-name";
import { chartLabels, nameWithCut, sizeOnCharts } from "@/lib/engine/run";
import type { ChartProblem, Crew, NormalizedChart, OkResult } from "@/lib/engine/types";
import type { CompleteJson } from "@/lib/llm/client";
import { draftExplanation, fillAndCheck, templateExplanation, withNextStep } from "@/lib/llm/explain";
import { readChart } from "@/lib/llm/read-chart";

/**
 * The fixed agent workflow (spec §7):
 * parse → normalize → validate (→ repair once | reject) → simulate → size → order → summarize
 * → explain (LLM, placeholders) → fill_and_check (→ template on any failure).
 * Every stage that ran is recorded in stages[] (docs/architecture.md, API contract).
 */

export type StageName =
  | "parse_chart"
  | "normalize"
  | "validate_chart"
  | "repair_parse"
  | "simulate"
  | "size"
  | "order"
  | "summarize"
  | "explain"
  | "fill_and_check";

export interface Stage {
  stage: StageName;
  status: "done" | "failed" | "skipped";
  detail: string;
  ms: number;
}

export type PlanResponse =
  | {
      status: "ok";
      chart: NormalizedChart;
      /** mixed order only: every chart, in input order (chart = the first) */
      charts?: NormalizedChart[];
      result: OkResult;
      /** expected people per ordered SKU who get it one size up (order table tag) */
      order_one_size_up: Record<string, number>;
      explanation: string;
      explanation_source: "llm" | "template";
      stages: Stage[];
    }
  | {
      status: "rejected";
      reason_code: string;
      reason: string;
      chart?: NormalizedChart;
      /** mixed order only: which chart (0-based) was rejected */
      chart_index?: number;
      stages: Stage[];
    }
  | { status: "unreadable"; problems: ChartProblem[]; chart_index?: number; stages: Stage[] }
  | { status: "invalid_input"; errors: string[] }
  | { status: "error"; message: string; stages: Stage[] };

export interface PipelineOptions {
  /** model call for parsing (tests inject a fake) */
  parseComplete?: CompleteJson;
  /** model call for the explanation (tests inject a fake) */
  explainComplete?: CompleteJson;
  explainTimeoutMs?: number;
  /** skip the explanation call and use the template (Phase 3 done-check; tests) */
  forceExplainFailure?: boolean;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function timed<T>(stages: Stage[], stage: StageName, fn: () => T, detail: (out: T) => string): T {
  const t0 = Date.now();
  const out = fn();
  stages.push({ stage, status: "done", detail: detail(out), ms: Date.now() - t0 });
  return out;
}

/**
 * One chart text, or two for a mixed order (e.g. a men's and a women's cut): each is read and
 * checked on its own (in parallel), then everyone is sized on both and one order mixes them.
 */
export async function runPipeline(
  crew: Crew,
  chartText: string | string[],
  opts: PipelineOptions = {},
): Promise<PlanResponse> {
  const errors = validateCrew(crew);
  if (errors.length) return { status: "invalid_input", errors };
  const texts = Array.isArray(chartText) ? chartText : [chartText];
  if (texts.length < 1 || texts.length > 2 || texts.some((t) => typeof t !== "string")) {
    return { status: "invalid_input", errors: ["send one or two chart texts"] };
  }
  const mixed = texts.length > 1;

  const stages: Stage[] = [];

  // parse → normalize → validate, with one repair retry (each chart on its own)
  let reads;
  try {
    reads = await Promise.all(texts.map((t) => readChart(t, { complete: opts.parseComplete })));
  } catch (err) {
    console.error("chart parsing failed:", (err as Error).message);
    return { status: "error", message: "Couldn't reach the chart reader. Please try again.", stages };
  }
  reads.forEach((read, k) =>
    stages.push(...read.steps.map((st) => (mixed ? { ...st, detail: `Chart ${k + 1}: ${st.detail}` } : st))),
  );
  for (let k = 0; k < reads.length; k++) {
    const read = reads[k];
    const at = mixed ? { chart_index: k } : {};
    if (read.status === "rejected") {
      return { status: "rejected", reason_code: read.reason_code, reason: read.reason, chart: read.chart, ...at, stages };
    }
    if (read.status === "unreadable") return { status: "unreadable", problems: read.problems, ...at, stages };
  }
  const charts = reads
    .map((r, k) => {
      if (r.status !== "ok") return null;
      // display name only: the cut comes from the pasted text in a mixed order, then "SIZE GUIDE" wording is dropped
      const name = mixed ? nameWithCut(r.chart.name, texts[k]) : r.chart.name;
      return { ...r.chart, name: cleanChartName(name) };
    })
    .filter((c): c is NormalizedChart => c !== null);
  const warnings = reads.flatMap((r) => (r.status === "ok" ? r.warnings : []));
  const chart = charts[0];
  const labels = chartLabels(charts);

  // engine (code): every number shown comes from here
  const pop = loadPopulation();
  const people = timed(stages, "simulate", () => simulateCrew(pop, crew), (p) =>
    `${crew.headcount} people simulated from ${p.n} NHANES adults aged ${crew.age_min}–${crew.age_max}, ${crew.pct_women}% women`,
  );
  const sized = timed(stages, "size", () => sizeOnCharts(people, charts), (tables) => {
    if (!labels) {
      const fits = tables[0].fitsChart.reduce((a, x) => a + x, 0);
      return `${fits} of ${people.n} NHANES adults fit a size on the chart`;
    }
    const per = tables.map((t, k) => `${t.fitsChart.reduce((a, x) => a + x, 0)} fit the ${labels[k]} chart`);
    const either = people.columns.age.reduce((a, _, i) => a + (tables.some((t) => t.fitsChart[i]) ? 1 : 0), 0);
    return `${per.join(", ")}; ${either} of ${people.n} NHANES adults fit at least one`;
  });
  const choice = timed(stages, "order", () => chooseOrder(people, mixed ? sized : sized[0], crew.max_skus), (c) =>
    `${c.method} search${mixed ? " over both charts' SKUs" : ""}; chose ${plural(c.chosen.length, "SKU")} (max ${crew.max_skus})`,
  );
  const result = timed(stages, "summarize", () => buildSummary(crew, charts, warnings, people, sized, choice), (r) =>
    `${plural(r.order.length, "order line")}, ${plural(r.units_ordered, "unit")}; ${Object.keys(r.facts).length} facts for the explanation`,
  );

  const orderOneSizeUp = oneSizeUpBySku(people, choice, crew.headcount);

  // explanation: LLM drafts with placeholders, code checks and fills, template on any failure
  let explanation: string | null = null;
  let fallbackWhy = "";
  const t0 = Date.now();
  if (result.order.length === 0) {
    // nothing to explain: an empty order always uses the template (spec §6)
    stages.push({ stage: "explain", status: "skipped", detail: "nothing ordered, so no explanation call", ms: 0 });
    fallbackWhy = "nothing is ordered";
  } else if (opts.forceExplainFailure) {
    stages.push({ stage: "explain", status: "skipped", detail: "explanation call turned off for this request", ms: 0 });
    fallbackWhy = "the explanation call was turned off";
  } else {
    let draft: string | null = null;
    try {
      draft = await draftExplanation(result.facts, {
        complete: opts.explainComplete,
        timeoutMs: opts.explainTimeoutMs,
      });
      stages.push({ stage: "explain", status: "done", detail: "draft written with placeholders", ms: Date.now() - t0 });
    } catch (err) {
      const why = (err as Error).message;
      stages.push({ stage: "explain", status: "failed", detail: why, ms: Date.now() - t0 });
      fallbackWhy = `the explanation call failed (${why})`;
    }
    if (draft !== null) {
      const t1 = Date.now();
      const filled = fillAndCheck(draft, result.facts);
      if (filled.ok) {
        // the next step is the same sentence the Next step box shows; the model doesn't write one
        explanation = withNextStep(filled.text, result);
        stages.push({ stage: "fill_and_check", status: "done", detail: "no stray numbers; values filled from the engine; next step added by code", ms: Date.now() - t1 });
      } else {
        fallbackWhy = `the draft failed the check (${filled.problems.join("; ")})`;
        stages.push({ stage: "fill_and_check", status: "failed", detail: `${fallbackWhy}; template used`, ms: Date.now() - t1 });
      }
    }
  }
  if (explanation !== null) {
    return {
      status: "ok",
      chart,
      ...(mixed ? { charts } : {}),
      result,
      order_one_size_up: orderOneSizeUp,
      explanation,
      explanation_source: "llm",
      stages,
    };
  }
  if (!stages.some((s) => s.stage === "fill_and_check")) {
    stages.push({ stage: "fill_and_check", status: "skipped", detail: `template used because ${fallbackWhy}`, ms: 0 });
  }
  return {
    status: "ok",
    chart,
    ...(mixed ? { charts } : {}),
    result,
    order_one_size_up: orderOneSizeUp,
    explanation: templateExplanation(result),
    explanation_source: "template",
    stages,
  };
}
