import type { OkResult } from "@/lib/engine/types";
import { pct } from "@/lib/ui/format";

/**
 * Women vs men bars: exact / one size up / size not ordered / outside the chart.
 * Segment edges are drawn straight from the engine's percentages (exact, covered, outside);
 * every label is an engine value.
 */
export function CoverageBars({ r }: { r: OkResult }) {
  const rows = (["women", "men"] as const)
    .map((sex) => ({
      sex,
      label: sex === "women" ? "Women" : "Men",
      exact: r.covered_exact_pct[sex],
      covered: r.covered_pct[sex],
      outside: r.outside_order.outside_chart_pct[sex],
    }))
    .filter((x) => x.exact !== null && x.covered !== null && x.outside !== null);
  if (!rows.length) return null;

  return (
    <div className="flex flex-col gap-3">
      {rows.map((x) => (
        <div key={x.sex} className="flex flex-col gap-1">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3 text-sm">
            <span className="font-medium">{x.label}</span>
            <span className="text-muted-foreground tabular-nums">
              {pct(x.covered)} covered ({pct(x.exact)} exact) · {pct(x.outside)} outside the chart
            </span>
          </div>
          <div
            className="relative h-3 w-full overflow-hidden rounded-full bg-muted ring-1 ring-border"
            role="img"
            aria-label={`${x.label}: ${pct(x.covered)} covered, ${pct(x.exact)} in their exact size, ${pct(x.outside)} outside the chart`}
          >
            <div className="absolute inset-y-0 left-0 bg-status-covered-up" style={{ width: `${x.covered}%` }} />
            <div className="absolute inset-y-0 left-0 bg-status-covered" style={{ width: `${x.exact}%` }} />
            <div className="absolute inset-y-0 right-0 bg-status-warning" style={{ width: `${x.outside}%` }} />
          </div>
        </div>
      ))}
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
        <Legend cls="bg-status-covered" label="Exact size" />
        <Legend cls="bg-status-covered-up" label="One size up" />
        <Legend cls="bg-muted ring-1 ring-border" label="Size not ordered" />
        <Legend cls="bg-status-warning" label="Outside the chart" />
      </ul>
    </div>
  );
}

function Legend({ cls, label }: { cls: string; label: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span className={`inline-block size-2.5 rounded-sm ${cls}`} aria-hidden />
      {label}
    </li>
  );
}
