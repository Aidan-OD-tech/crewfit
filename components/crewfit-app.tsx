"use client";

import { useRef, useState } from "react";
import { ChartInput } from "@/components/chart-input";
import { CrewForm } from "@/components/crew-form";
import { EmptyState } from "@/components/empty-state";
import type { ExampleKey } from "@/components/example-buttons";
import { RunningSteps } from "@/components/pipeline-steps";
import { ResultView } from "@/components/result-view";
import { ErrorCard, InvalidInputCard, RejectedCard, UnreadableCard } from "@/components/status-cards";
import { Button } from "@/components/ui/button";
import type { Crew } from "@/lib/engine/types";
import type { PlanResponse } from "@/lib/pipeline";
import { checkCrew, DEMO_CREW, toDraft, type CrewDraft, type CrewField } from "@/lib/ui/format";

/** Same cap as app/api/plan/route.ts. */
const MAX_CHART_CHARS = 20_000;

type View =
  | { kind: "empty" }
  | { kind: "running" }
  | { kind: "response"; res: PlanResponse }
  | { kind: "network_error"; message: string };

export function CrewFitApp({ examples }: { examples: Record<Exclude<ExampleKey, "mixed">, string> }) {
  const [draft, setDraft] = useState<CrewDraft>(() => toDraft(DEMO_CREW));
  const [chartText, setChartText] = useState("");
  /** second chart for a mixed order; null = only one chart */
  const [chartText2, setChartText2] = useState<string | null>(null);
  const [view, setView] = useState<View>({ kind: "empty" });
  const last = useRef<{ crew: Crew; texts: string[] } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);

  const { crew, errors } = checkCrew(draft);
  const running = view.kind === "running";
  const texts = chartText2 !== null && chartText2.trim() ? [chartText, chartText2] : [chartText];
  const chartOk = chartText.trim().length > 0 && texts.every((t) => t.length <= MAX_CHART_CHARS);
  const canRun = !!crew && chartOk && !running;

  async function run(c: Crew, runTexts: string[]) {
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    last.current = { crew: c, texts: runTexts };
    setView({ kind: "running" });
    // stacked layout: bring the results into view
    if (window.matchMedia("(max-width: 1023px)").matches) {
      requestAnimationFrame(() => resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    }
    try {
      const r = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        // ?template=1 forces the template summary (to show the "summary fell back" state)
        body: JSON.stringify({
          crew: c,
          ...(runTexts.length > 1 ? { chart_texts: runTexts } : { chart_text: runTexts[0] }),
          ...(new URLSearchParams(window.location.search).get("template") === "1"
            ? { options: { force_explain_failure: true } }
            : {}),
        }),
        signal: ctrl.signal,
      });
      let res: PlanResponse;
      try {
        res = (await r.json()) as PlanResponse;
      } catch {
        throw new Error(`the server answered ${r.status} without a result`);
      }
      if (ctrl.signal.aborted) return;
      setView({ kind: "response", res });
    } catch (err) {
      if (ctrl.signal.aborted) return;
      console.error(err);
      setView({ kind: "network_error", message: "Couldn't reach CrewFit. Check your connection and try again." });
    }
  }

  function onExample(key: ExampleKey) {
    setDraft(toDraft(DEMO_CREW));
    if (key === "mixed") {
      setChartText(examples.mens);
      setChartText2(examples.womens);
      void run(DEMO_CREW, [examples.mens, examples.womens]);
      return;
    }
    const text = examples[key];
    setChartText(text);
    setChartText2(null);
    void run(DEMO_CREW, [text]);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (canRun && crew) void run(crew, texts);
  }

  function retry() {
    if (last.current) void run(last.current.crew, last.current.texts);
  }

  const setField = (field: CrewField, value: string) => setDraft((d) => ({ ...d, [field]: value }));

  return (
    <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:gap-10">
      <form onSubmit={onSubmit} className="flex flex-col gap-8 self-start rounded-lg border bg-card p-5 sm:p-6 lg:sticky lg:top-6 lg:max-h-[calc(100vh-3rem)] lg:overflow-y-auto">
        <CrewForm draft={draft} errors={errors} onChange={setField} disabled={running} />
        <ChartInput
          value={chartText}
          onChange={setChartText}
          second={chartText2}
          onSecondChange={setChartText2}
          onExample={onExample}
          onClear={() => {
            setChartText("");
            setChartText2(null);
          }}
          disabled={running}
          maxChars={MAX_CHART_CHARS}
        />
        <div className="flex flex-col gap-2">
          <Button type="submit" size="lg" className="h-11 text-base" disabled={!canRun}>
            {running ? "Building your order…" : "Build my order"}
          </Button>
          {!running && !chartText.trim() && (
            <p className="text-xs text-muted-foreground">Paste a size chart (or try an example) to build an order.</p>
          )}
          {!running && !crew && chartText.trim() && (
            <p className="text-xs text-destructive">Fix the crew details above to continue.</p>
          )}
        </div>
      </form>

      <div ref={resultsRef} className="flex scroll-mt-6 flex-col gap-8" aria-live="polite" aria-busy={running}>
        {view.kind === "empty" && <EmptyState onExample={onExample} />}
        {view.kind === "running" && (
          <div className="rounded-lg border bg-card p-6">
            <RunningSteps />
          </div>
        )}
        {view.kind === "network_error" && <ErrorCard message={view.message} onRetry={retry} />}
        {view.kind === "response" && <Response res={view.res} onRetry={retry} />}
      </div>
    </div>
  );
}

function Response({ res, onRetry }: { res: PlanResponse; onRetry: () => void }) {
  switch (res.status) {
    case "ok":
      return <ResultView res={res} />;
    case "rejected":
      return (
        <RejectedCard
          code={res.reason_code}
          reason={res.chart_index !== undefined ? `Chart ${res.chart_index + 1}: ${res.reason}` : res.reason}
          chart={res.chart}
          stages={res.stages}
        />
      );
    case "unreadable":
      return <UnreadableCard problems={res.problems} stages={res.stages} />;
    case "invalid_input":
      return <InvalidInputCard errors={res.errors} />;
    case "error":
      return <ErrorCard message={res.message} onRetry={onRetry} />;
  }
}
