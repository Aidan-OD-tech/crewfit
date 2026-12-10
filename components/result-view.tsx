import { CircleAlert } from "lucide-react";
import { ConfidenceCard } from "@/components/confidence-card";
import { CoverageBars } from "@/components/coverage-bars";
import { Disclosure } from "@/components/disclosure";
import { LeftOutPanel } from "@/components/left-out-panel";
import { OrderTable } from "@/components/order-table";
import { WorkTrace } from "@/components/work-trace";
import { nextStepText } from "@/lib/llm/fill";
import type { PlanResponse } from "@/lib/pipeline";

type Ok = Extract<PlanResponse, { status: "ok" }>;

/** The result, top to bottom (docs/design.md): headline + bars + order, who's left out (with the next step), confidence, trace. */
export function ResultView({ res }: { res: Ok }) {
  const r = res.result;
  const f = r.facts;
  const noOrder = r.order.length === 0 || r.covered_expected < 1;
  const step = nextStepText(r);
  const charts = res.charts ?? [res.chart];
  const dims = charts.flatMap((c) => [...Object.keys(c.dims), ...(c.lengths_height_in ? ["stature"] : [])]);
  const dimsUnique = [...new Set(dims)];

  return (
    <div className="flex flex-col gap-8">
      {/* First screen: headline, women and men bars, the order. */}
      <section aria-labelledby="headline" className="flex flex-col gap-6 rounded-lg border bg-card p-5 sm:p-6">
        <div className="flex flex-col gap-3">
          <p className="text-xs text-muted-foreground">
            {r.chart} · {r.crew.headcount} people, {r.crew.pct_women}% women, ages {r.crew.age_min}–{r.crew.age_max},
            up to {r.crew.max_skus} SKUs
          </p>
          {noOrder ? (
            <h2 id="headline" className="flex items-start gap-2 text-xl font-semibold">
              <CircleAlert className="mt-1 size-5 shrink-0 text-status-warning" aria-hidden />
              This chart fits almost no one in this crew.
            </h2>
          ) : (
            <div className="flex flex-col gap-1">
              <h2 id="headline" className="text-xl leading-snug font-semibold sm:text-2xl">
                This order fits about{" "}
                <span className="tabular-nums">
                  {f.covered_people} of {f.headcount}
                </span>{" "}
                people ({f.covered_pct})
              </h2>
              <p className="text-base">
                <span className="font-semibold text-status-covered tabular-nums">{f.exact_people}</span> in their exact
                size
                {f.one_size_up_people !== "0" ? (
                  <>
                    {" "}
                    and <span className="font-semibold tabular-nums">{f.one_size_up_people}</span> one size up{" "}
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

        <CoverageBars r={r} />

        {!noOrder && (
          <div className="flex flex-col gap-2 border-t pt-5">
            <h3 id="order-h" className="text-base font-semibold">
              Suggested order
            </h3>
            <OrderTable r={r} oneSizeUp={res.order_one_size_up ?? {}} />
          </div>
        )}

        <div className="border-t pt-4">
          <Disclosure title="Read the full summary" flat>
            <p className="max-w-prose text-sm leading-relaxed">{res.explanation}</p>
          </Disclosure>
        </div>
      </section>

      <LeftOutPanel r={r} nextStep={step} />

      <div className="flex flex-col gap-4">
        <ConfidenceCard r={r} dims={dimsUnique} />
        <WorkTrace stages={res.stages} chart={res.chart} charts={res.charts} explanationSource={res.explanation_source} />
      </div>
    </div>
  );
}
