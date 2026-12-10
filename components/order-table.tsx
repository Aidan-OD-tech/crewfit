import type { OkResult } from "@/lib/engine/types";
import { one } from "@/lib/ui/format";

/**
 * Split an engine SKU ("L · Short", "Men's 2XL · Regular", "Women's XL") into its parts for display.
 * Display only: the SKU string itself is still what the copy buttons send.
 */
export function skuParts(sku: string, labels: string[] = []) {
  const label = labels.find((l) => sku.startsWith(`${l} `));
  const rest = label ? sku.slice(label.length + 1) : sku;
  const [size, ...length] = rest.split(" · ");
  return { cut: label ?? null, size, length: length.join(" · ") || null };
}

/**
 * Suggested order as a row of size tags, like the sewn-in labels on the garments:
 * size on a navy tag, length and cut beside it, quantity on the right. Totals at the end.
 */
export function OrderTable({ r, oneSizeUp }: { r: OkResult; oneSizeUp: Record<string, number> }) {
  const labels = r.charts?.map((c) => c.label) ?? [];
  return (
    <div>
      <ul aria-label="Suggested order" className="grid gap-2 sm:grid-cols-2">
        {r.order.map((o) => {
          const up = oneSizeUp[o.sku] ?? 0;
          const p = skuParts(o.sku, labels);
          return (
            <li key={o.sku} className="flex items-center gap-3 rounded-md border bg-card p-2 pr-4">
              <span
                className="font-display flex h-11 min-w-12 items-center justify-center rounded-sm bg-foreground px-2 text-lg font-bold text-background"
                aria-hidden
              >
                {p.size}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="sr-only">{o.sku}: </span>
                <span className="text-sm font-medium" aria-hidden>
                  {[p.cut, p.length].filter(Boolean).join(", ") || "One length"}
                </span>
                {up >= 0.5 && (
                  <span
                    className="flex items-center gap-1.5 text-xs text-muted-foreground"
                    title={`About ${one(up)} of the people on this line wear it one size up`}
                  >
                    <span className="inline-block size-2 rounded-full bg-status-covered-up" aria-hidden />
                    includes one size up
                  </span>
                )}
              </span>
              <span className="font-display text-2xl font-semibold tabular-nums">
                <span className="mr-1 text-lg font-normal text-muted-foreground" aria-hidden>
                  ×
                </span>
                {o.quantity}
                <span className="sr-only"> units</span>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 flex items-baseline justify-between border-t-2 border-foreground pt-2">
        <span className="text-sm font-semibold">Units ordered</span>
        <span className="font-display text-2xl font-bold tabular-nums">{r.units_ordered}</span>
      </p>
    </div>
  );
}
