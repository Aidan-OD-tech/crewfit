"use client";

import { CircleAlert, Loader2, RotateCcw } from "lucide-react";
import { useRef, useState } from "react";
import { ConfidenceCard } from "@/components/confidence-card";
import { CopyOrder } from "@/components/copy-order";
import { CoverageBars } from "@/components/coverage-bars";
import { Disclosure } from "@/components/disclosure";
import { LeftOutPanel } from "@/components/left-out-panel";
import { OrderTable } from "@/components/order-table";
import { WorkTrace } from "@/components/work-trace";
import { Button } from "@/components/ui/button";
import type { OkResult } from "@/lib/engine/types";
import { nextStepText } from "@/lib/llm/fill";
import type { PlanResponse } from "@/lib/pipeline";
import type { RescoreResponse } from "@/lib/rescore";
import {
  effectiveOrder,
  isEdited,
  keepOverrides,
  skusOf,
  stepQty,
  withSku,
  withoutSku,
  type QtyOverrides,
} from "@/lib/ui/edit-order";

type Ok = Extract<PlanResponse, { status: "ok" }>;

/** The result, top to bottom: headline + the order (with copy buttons), who's left out (with the next step), then "How this was worked out" (women vs men bars, summary, confidence, trace). */
export function ResultView({ res }: { res: Ok }) {
  const reco = res.result;
  // the order the buyer is looking at: CrewFit's pick until they add or remove a size
  const [cur, setCur] = useState<{ result: OkResult; oneUp: Record<string, number> }>({
    result: reco,
    oneUp: res.order_one_size_up ?? {},
  });
  const [overrides, setOverrides] = useState<QtyOverrides>({});
  const [busy, setBusy] = useState(false);
  /** the suggested SKU being added, for its "Adding…" state */
  const [pending, setPending] = useState<string | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  const r = cur.result;
  const f = r.facts;
  const lines = effectiveOrder(r, overrides);
  const edited = isEdited(reco, r, overrides);
  const setChanged = skusOf(reco).sort().join() !== skusOf(r).sort().join();
  const noOrder = r.order.length === 0 || r.covered_expected < 1;
  const step = nextStepText(r);
  const charts = res.charts ?? [res.chart];
  const dims = charts.flatMap((c) => [...Object.keys(c.dims), ...(c.lengths_height_in ? ["stature"] : [])]);
  const dimsUnique = [...new Set(dims)];

  /** Score a different set of sizes on the same crew and charts (engine only, no LLM). */
  async function rescore(skus: string[]) {
    abort.current?.abort();
    const ctrl = new AbortController();
    abort.current = ctrl;
    setBusy(true);
    setEditError(null);
    try {
      const resp = await fetch("/api/rescore", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ crew: reco.crew, charts, skus }),
        signal: ctrl.signal,
      });
      const out = (await resp.json()) as RescoreResponse;
      if (ctrl.signal.aborted) return;
      if (out.status !== "ok") throw new Error(out.errors.join("; "));
      setCur({ result: out.result, oneUp: out.order_one_size_up });
      setOverrides((o) => keepOverrides(out.result, o));
    } catch (err) {
      if (ctrl.signal.aborted) return;
      console.error(err);
      setEditError("Couldn't update the numbers. Try again, or reset to the recommended order.");
    } finally {
      if (!ctrl.signal.aborted) {
        setBusy(false);
        setPending(null);
      }
    }
  }

  const addSku = (sku: string) => {
    setPending(sku);
    void rescore(withSku(skusOf(r), sku));
  };
  const removeSku = (sku: string) => void rescore(withoutSku(skusOf(r), sku));
  const changeQty = (sku: string, delta: number) => {
    const now = lines.find((l) => l.sku === sku)?.quantity ?? 1;
    const base = r.order.find((o) => o.sku === sku)?.quantity;
    const next = stepQty(now, delta);
    setOverrides((o) => {
      const rest = Object.fromEntries(Object.entries(o).filter(([s]) => s !== sku));
      return next === base ? rest : { ...rest, [sku]: next };
    });
  };
  function reset() {
    abort.current?.abort();
    setBusy(false);
    setPending(null);
    setEditError(null);
    setCur({ result: reco, oneUp: res.order_one_size_up ?? {} });
    setOverrides({});
  }

  return (
    <div className="animate-result-in flex flex-col gap-6">
      {/* What a buyer needs: how many it fits, the order, and a way to send it. */}
      <section aria-labelledby="headline" className="flex flex-col gap-7 border border-t-4 border-t-foreground bg-card p-5 sm:p-7">
        <div className="flex flex-col gap-3">
          <p className="text-xs font-medium tracking-[0.04em] text-muted-foreground uppercase">
            {r.chart}, for {r.crew.headcount} people ({r.crew.pct_women}% women, ages {r.crew.age_min}–{r.crew.age_max}),
            up to {r.crew.max_skus} SKUs
          </p>
          {noOrder ? (
            <h2 id="headline" className="font-display flex items-start gap-2 text-[26px] leading-[1.12] font-black tracking-[-0.025em]">
              <CircleAlert className="mt-1 size-5 shrink-0 text-status-warning" aria-hidden />
              This chart fits almost no one in this crew.
            </h2>
          ) : (
            <div className="flex flex-col gap-3">
              <h2 id="headline" className="font-display text-[26px] leading-[1.12] font-black tracking-[-0.025em] sm:text-[34px]">
                {setChanged ? "Your edited order fits about" : "This order fits about"}{" "}
                <span className="tabular-nums">
                  {f.covered_people} of {f.headcount}
                </span>{" "}
                people ({f.covered_pct})
              </h2>
              <p className="border-l-[3px] border-l-status-covered bg-secondary px-3.5 py-2.5 text-sm text-ink-2">
                <span className="font-extrabold text-status-covered tabular-nums">{f.exact_people}</span> in their exact
                size
                {f.one_size_up_people !== "0" ? (
                  <>
                    {" "}
                    and <span className="font-extrabold text-foreground tabular-nums">{f.one_size_up_people}</span> one size up{" "}
                    <span className="text-muted-foreground">(plan a try-on)</span>
                  </>
                ) : (
                  <span className="text-muted-foreground"> (nobody needs one size up)</span>
                )}
              </p>
            </div>
          )}
          {r.confidence.not_checked.length > 0 && (
            <p className="flex items-start gap-1.5 text-sm font-medium">
              <CircleAlert className="mt-0.5 size-4 shrink-0 text-status-warning" aria-hidden />
              Not checked: {r.confidence.not_checked.join(", ")}
            </p>
          )}
        </div>

        {setChanged && (
          <p className="-mt-4 text-xs leading-[1.45] text-muted-foreground">
            CrewFit&apos;s recommended order fit about {reco.facts.covered_people} of {reco.facts.headcount} (
            {reco.facts.exact_people} exact, {reco.facts.one_size_up_people} one size up).
            {r.order.length > r.crew.max_skus &&
              ` Yours stocks ${r.order.length} sizes, more than your limit of ${r.crew.max_skus}.`}
          </p>
        )}

        <div className="flex flex-col gap-4" aria-busy={busy}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <h3 id="order-h" className="font-display text-[18px] leading-[1.25] font-extrabold tracking-[-0.015em] sm:text-[20px]">
              What to order
            </h3>
            {edited && (
              <span className="border-[1.5px] border-foreground bg-primary px-1.5 py-px text-[11px] font-bold tracking-[0.04em] text-primary-foreground uppercase">
                Edited
              </span>
            )}
            {busy && (
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground" role="status">
                <Loader2 className="size-3.5 animate-spin" aria-hidden />
                Updating the numbers…
              </span>
            )}
            {edited && (
              <Button type="button" variant="outline" className="ml-auto min-h-10 px-3 sm:min-h-8" onClick={reset}>
                <RotateCcw aria-hidden />
                Reset to recommended
              </Button>
            )}
          </div>
          <p className="text-xs leading-[1.45] text-muted-foreground">
            Add or remove sizes to see who that covers. Changing a quantity only adds or drops spare units.
          </p>
          {editError && (
            <p className="text-sm text-destructive" role="alert">
              {editError}
            </p>
          )}
          {r.order.length > 0 && (
            <OrderTable
              r={r}
              lines={lines}
              oneSizeUp={cur.oneUp}
              disabled={busy}
              onQty={changeQty}
              onRemove={removeSku}
            />
          )}
          {r.order.length > 0 && <CopyOrder r={r} order={lines} />}
        </div>
      </section>

      <LeftOutPanel r={r} nextStep={step} onAdd={addSku} disabled={busy} pending={pending} />

      {/* Everything behind the numbers, for anyone who wants to check the work. */}
      <section id="how-worked-out" aria-label="How this was worked out" className="scroll-mt-6">
        <Disclosure title="How this was worked out" hint="Women vs men, the written summary, confidence, and every step the app took">
          <div className="flex flex-col gap-6">
            <div className="flex flex-col gap-3">
              <h4 className="text-sm font-semibold">Women and men</h4>
              <CoverageBars r={r} />
            </div>
            <div className="flex flex-col gap-2">
              <h4 className="text-sm font-semibold">Summary</h4>
              {setChanged && (
                <p className="text-xs text-muted-foreground">This summary describes CrewFit&apos;s recommended order, not your edits.</p>
              )}
              <p className="max-w-prose text-sm leading-relaxed">{res.explanation}</p>
            </div>
            <ConfidenceCard r={r} dims={dimsUnique} />
            <WorkTrace title="Each step the app took" stages={res.stages} chart={res.chart} charts={res.charts} explanationSource={res.explanation_source} />
          </div>
        </Disclosure>
      </section>
    </div>
  );
}
