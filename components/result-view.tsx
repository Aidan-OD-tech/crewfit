import { CircleAlert } from "lucide-react";
import { ConfidenceCard } from "@/components/confidence-card";
import { CopyOrder } from "@/components/copy-order";
import { CoverageBars } from "@/components/coverage-bars";
import { Disclosure } from "@/components/disclosure";
import { LeftOutPanel } from "@/components/left-out-panel";
import { OrderTable } from "@/components/order-table";
import { WorkTrace } from "@/components/work-trace";
import { nextStepText } from "@/lib/llm/fill";
import type { PlanResponse } from "@/lib/pipeline";

type Ok = Extract<PlanResponse, { status: "ok" }>;

/** The result, top to bottom: headline + the order (with copy buttons), who's left out (with the next step), then "How this was worked out" (women vs men bars, summary, confidence, trace). */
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
      {/* What a buyer needs: how many it fits, the order, and a way to send it. */}
      <section aria-labelledby="headline" className="flex flex-col gap-8 rounded-md border border-t-4 border-t-foreground bg-card p-5 sm:p-8">
        <div className="flex flex-col gap-3">
          <p className="text-sm text-muted-foreground">
            {r.chart}, for {r.crew.headcount} people ({r.crew.pct_women}% women, ages {r.crew.age_min}–{r.crew.age_max}),
            up to {r.crew.max_skus} SKUs
          </p>
          {noOrder ? (
            <h2 id="headline" className="font-display flex items-start gap-2 text-2xl font-bold">
              <CircleAlert className="mt-1 size-5 shrink-0 text-status-warning" aria-hidden />
              This chart fits almost no one in this crew.
            </h2>
          ) : (
            <div className="flex flex-col gap-1">
              <h2 id="headline" className="font-display text-2xl leading-tight font-bold sm:text-4xl">
                This order fits about{" "}
                <span className="tabular-nums">
                  {f.covered_people} of {f.headcount}
                </span>{" "}
                people ({f.covered_pct})
              </h2>
              <p className="mt-2 text-lg">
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

        {!noOrder && (
          <div className="flex flex-col gap-4">
            <h3 id="order-h" className="font-display text-xl font-bold">
              What to order
            </h3>
            <OrderTable r={r} oneSizeUp={res.order_one_size_up ?? {}} />
            <CopyOrder r={r} />
          </div>
        )}
      </section>

      <LeftOutPanel r={r} nextStep={step} />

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
