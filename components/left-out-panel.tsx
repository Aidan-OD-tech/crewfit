import { ArrowRight, Plus, UserX } from "lucide-react";
import type { OkResult } from "@/lib/engine/types";
import { one } from "@/lib/ui/format";

/**
 * Layer 2: who's left out, with the next step at the end. White card with a thin amber rule;
 * never colour alone (icon + words + numbers).
 */
export function LeftOutPanel({
  r,
  nextStep,
  onAdd,
  disabled,
}: {
  r: OkResult;
  nextStep?: string | null;
  /** add a suggested SKU to the order (the page rescores it) */
  onAdd?: (sku: string) => void;
  disabled?: boolean;
}) {
  const o = r.outside_order;
  // reasons that round to 0.0 people are noise; the engine still reports them
  const reasons = Object.entries(o.outside_chart_by_reason).filter(([, n]) => n > 0);
  const showNotOrdered = o.fits_chart_but_size_not_ordered > 0 || o.add_next.length > 0;
  const biggest = Math.max(0, ...reasons.map(([, n]) => n));

  return (
    <section
      aria-labelledby="left-out-h"
      className="flex flex-col gap-6 rounded-md border border-t-4 border-t-status-warning bg-card p-5 sm:p-8"
    >
      <h3 id="left-out-h" className="font-display flex items-center gap-2 text-xl font-bold">
        <UserX className="size-5 text-status-warning" aria-hidden />
        Who&apos;s left out
      </h3>

      {showNotOrdered && (
        <div className="flex flex-col gap-2">
          <p className="text-sm">
            <span className="font-semibold tabular-nums">About {one(o.fits_chart_but_size_not_ordered)} people</span>{" "}
            fit the chart, but their size isn&apos;t in this order.
          </p>
          {o.add_next.length > 0 && (
            <>
              <ul className="flex flex-wrap gap-2">
                {o.add_next.map((a) => (
                  <li key={a.sku}>
                    <button
                      type="button"
                      disabled={disabled || !onAdd}
                      onClick={() => onAdd?.(a.sku)}
                      aria-label={`Add ${a.sku} to the order`}
                      className="flex items-center gap-2 rounded-sm border px-3 py-1.5 text-left text-sm outline-none hover:border-foreground hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
                    >
                      <Plus className="size-3.5 shrink-0" aria-hidden />
                      <span>
                        Add <span className="font-semibold">{a.sku}</span>:{" "}
                        <span className="tabular-nums">+{one(a.adds_exact_expected)}</span> in their exact size,{" "}
                        <span className="tabular-nums">+{one(a.adds_covered_expected)}</span> newly covered
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <p className="text-xs text-muted-foreground">
                Click one to add it to the order and see the numbers update. &ldquo;Newly covered&rdquo; counts people
                who had no size in the order before.
              </p>
            </>
          )}
        </div>
      )}

      <div className="flex flex-col gap-3">
        <p className="text-sm">
          <span className="font-semibold tabular-nums">About {one(o.outside_chart_expected)} people</span> have no size
          on this chart.
        </p>
        {reasons.length > 0 && (
          <ul className="flex flex-col gap-3">
            {reasons.map(([reason, n]) => {
              const bySex = o.outside_chart_by_reason_and_sex[reason];
              return (
                <li key={reason} className="flex flex-col gap-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
                    <span>
                      <span className="font-medium tabular-nums">{one(n)}</span> {reason}
                    </span>
                    {bySex && (
                      <span className="text-xs text-muted-foreground tabular-nums">
                        {one(bySex.women)} women, {one(bySex.men)} men
                      </span>
                    )}
                  </div>
                  {bySex && biggest > 0 && (
                    <div className="h-2.5 w-full rounded-full bg-muted" aria-hidden>
                      <div
                        className="flex h-full overflow-hidden rounded-full"
                        style={{ width: `${(n / biggest) * 100}%` }}
                      >
                        <div className="h-full bg-status-warning" style={{ flexGrow: bySex.women }} />
                        <div className="h-full bg-status-warning/45" style={{ flexGrow: bySex.men }} />
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {reasons.length > 0 && (
          <ul className="flex gap-4 text-xs text-muted-foreground" aria-hidden>
            <li className="flex items-center gap-1.5">
              <span className="inline-block size-2.5 rounded-sm bg-status-warning" /> Women
            </li>
            <li className="flex items-center gap-1.5">
              <span className="inline-block size-2.5 rounded-sm bg-status-warning/45" /> Men
            </li>
          </ul>
        )}
      </div>

      {nextStep && (
        <div className="flex items-start gap-3 rounded-md border border-l-[3px] border-l-status-covered bg-card p-4">
          <ArrowRight className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          <div className="flex flex-col gap-0.5">
            <h4 className="text-sm font-semibold">Next step</h4>
            <p className="text-sm">{nextStep}</p>
          </div>
        </div>
      )}
    </section>
  );
}
