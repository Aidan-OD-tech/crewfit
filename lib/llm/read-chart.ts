import { normalizeChart, validateChart } from "@/lib/engine/chart";
import type { ChartProblem, NormalizedChart } from "@/lib/engine/types";
import type { CompleteJson } from "./client";
import { parseChart, type ParseAttempt } from "./parse-chart";

/**
 * parse → normalize → validate, with one bounded repair retry (spec §3–4, §7).
 * Reject-kind problems stop immediately; repairable ones get exactly one retry.
 */

export interface ReadStep {
  stage: "parse_chart" | "repair_parse" | "normalize" | "validate_chart";
  status: "done" | "failed";
  detail: string;
  ms: number;
}

export type ReadChartResult =
  | { status: "ok"; chart: NormalizedChart; warnings: string[]; steps: ReadStep[] }
  | {
      status: "rejected";
      reason_code: string;
      reason: string;
      problems: ChartProblem[];
      chart: NormalizedChart;
      steps: ReadStep[];
    }
  | { status: "unreadable"; problems: ChartProblem[]; chart?: NormalizedChart; steps: ReadStep[] };

const EMPTY: ChartProblem = {
  code: "empty",
  kind: "repairable",
  message: "Couldn't find a size table in that text.",
};

function describe(chart: NormalizedChart, warnings: string[]): string {
  const dims = Object.keys(chart.dims).join(", ") || "no supported measurements";
  const notChecked = warnings.length ? `; not checked: ${chart.unrecognized.join(", ")}` : "";
  return `${chart.measure} chart; ${chart.sizes.length} sizes; ${dims}${notChecked}`;
}

export async function readChart(chartText: string, opts: { complete?: CompleteJson } = {}): Promise<ReadChartResult> {
  const steps: ReadStep[] = [];
  if (!chartText.trim()) return { status: "unreadable", problems: [EMPTY], steps };

  let repairProblems: ChartProblem[] | null = null;
  let previous: string | undefined;
  for (let attempt = 0; attempt < 2; attempt++) {
    const stage = attempt === 0 ? "parse_chart" : "repair_parse";
    const t0 = Date.now();
    let parsed: ParseAttempt;
    try {
      parsed = await parseChart(chartText, {
        complete: opts.complete,
        repair: repairProblems ? { previous, problems: repairProblems } : undefined,
      });
    } catch (err) {
      steps.push({ stage, status: "failed", detail: (err as Error).message, ms: Date.now() - t0 });
      throw err;
    }
    previous = parsed.rawText;

    if (!parsed.chart) {
      steps.push({ stage, status: "failed", detail: "output didn't match the chart schema", ms: Date.now() - t0 });
      repairProblems = parsed.shapeProblems;
      continue;
    }
    steps.push({ stage, status: "done", detail: `read ${parsed.chart.sizes.length} sizes`, ms: Date.now() - t0 });

    const t1 = Date.now();
    const chart = normalizeChart(parsed.chart);
    steps.push({ stage: "normalize", status: "done", detail: `units ${parsed.chart.units} → in`, ms: Date.now() - t1 });

    const t2 = Date.now();
    const { problems, warnings } = validateChart(chart);
    const reject = problems.find((p) => p.kind === "reject");
    if (reject) {
      steps.push({ stage: "validate_chart", status: "failed", detail: `rejected: ${reject.code}`, ms: Date.now() - t2 });
      return { status: "rejected", reason_code: reject.code, reason: reject.message, problems, chart, steps };
    }
    if (!problems.length) {
      steps.push({ stage: "validate_chart", status: "done", detail: describe(chart, warnings), ms: Date.now() - t2 });
      return { status: "ok", chart, warnings, steps };
    }
    steps.push({
      stage: "validate_chart",
      status: "failed",
      detail: `needs repair: ${problems.map((p) => p.code).join(", ")}`,
      ms: Date.now() - t2,
    });
    if (attempt === 1) return { status: "unreadable", problems, chart, steps };
    repairProblems = problems;
  }
  return { status: "unreadable", problems: repairProblems ?? [EMPTY], steps };
}
