import { ArrowRight, Loader2, Plus, UserX } from "lucide-react";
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
  pending,
}: {
  r: OkResult;
  nextStep?: string | null;
  /** add a suggested SKU to the order (the page rescores it) */
  onAdd?: (sku: string) => void;
  disabled?: boolean;
  /** the suggestion being added right now */
  pending?: string | null;
}) {
  const o = r.outside_order;
  // reasons that round to 0.0 people are noise; the engine still reports them
  const reasons = Object.entries(o.outside_chart_by_reason).filter(([, n]) => n > 0);
  const showNotOrdered = o.fits_chart_but_size_not_ordered > 0 || o.add_next.length > 0;
  const biggest = Math.max(0, ...reasons.map(([, n]) => n));

  return (
    <section
      aria-labelledby="left-out-h"
      className="flex flex-col gap-6 border border-t-4 border-t-status-warning bg-card p-5 sm:p-7"
    >
      <h3 id="left-out-h" className="font-display text-[18px] leading-[1.25] font-extrabold tracking-[-0.015em] sm:text-[20px] flex items-center gap-2">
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
              <ul className="flex flex-col gap-2">
                {o.add_next.map((a) => {
                  const adding = pending === a.sku;
                  return (
                    <li key={a.sku}>
                      <button
                        type="button"
                        disabled={disabled || !onAdd}
                        onClick={() => onAdd?.(a.sku)}
                        aria-label={`Add ${a.sku} to the order`}
                        aria-busy={adding}
                        className={`flex min-h-11 w-full flex-col gap-0.5 border px-3.5 py-2.5 text-left transition-colors ease-tool outline-none focus-hivis active:translate-y-px sm:flex-row sm:items-center sm:justify-between sm:gap-3 ${
                          adding
                            ? "border-foreground bg-secondary"
                            : "bg-card hover:border-foreground hover:bg-secondary disabled:opacity-50"
                        }`}
                      >
                        <span className="flex items-center gap-2 text-sm font-semibold">
                          {adding ? (
                            <Loader2 className="size-3.5 shrink-0 animate-spin" aria-hidden />
                          ) : (
                            <Plus className="size-3.5 shrink-0" aria-hidden />
                          )}
                          {adding ? "Adding" : "Add"} {a.sku}
                        </span>
                        <span className="pl-5.5 text-xs text-muted-foreground tabular-nums sm:pl-0">
                          +{one(a.adds_exact_expected)} in their exact size, +{one(a.adds_covered_expected)} newly covered
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              <p className="text-xs leading-[1.45] text-muted-foreground">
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
                  <div className="flex flex-col gap-0.5 text-sm sm:flex-row sm:items-baseline sm:justify-between sm:gap-3">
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
                    <div className="h-2.5 w-full bg-background" aria-hidden>
                      <div
                        className="flex h-full gap-px overflow-hidden transition-[width] duration-[250ms] ease-tool"
                        style={{ width: `${(n / biggest) * 100}%` }}
                      >
                        <div className="h-full bg-status-warning" style={{ flexGrow: bySex.women }} />
                        <div className="h-full bg-men-bar" style={{ flexGrow: bySex.men }} />
                      </div>
                    </div>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {reasons.length > 0 && (
          <ul className="flex gap-4 text-xs text-ink-2" aria-hidden>
            <li className="flex items-center gap-1.5">
              <span className="inline-block size-2.5 bg-status-warning" /> Women
            </li>
            <li className="flex items-center gap-1.5">
              <span className="inline-block size-2.5 bg-men-bar" /> Men
            </li>
          </ul>
        )}
      </div>

      {nextStep && (
        <div className="flex items-start gap-3 border border-l-4 border-status-warning-line border-l-status-warning bg-status-warning-soft p-3.5">
          <ArrowRight className="mt-0.5 size-4 shrink-0 text-foreground" aria-hidden />
          <div className="flex flex-col gap-0.5">
            <h4 className="text-xs font-bold tracking-[0.04em] uppercase">Next step</h4>
            <p className="text-sm">{nextStep}</p>
          </div>
        </div>
      )}
    </section>
  );
}
