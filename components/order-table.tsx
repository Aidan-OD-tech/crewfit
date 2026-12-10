import { Minus, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { OkResult } from "@/lib/engine/types";
import type { OrderLine } from "@/lib/ui/edit-order";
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
 * The order as a row of size tags, like the sewn-in labels on the garments: size on a navy tag,
 * length and cut beside it, then the quantity with − / + and a remove button. Total at the end.
 */
export function OrderTable({
  r,
  lines,
  oneSizeUp,
  disabled,
  onQty,
  onRemove,
}: {
  r: OkResult;
  /** the lines to show: the engine's, with any quantities the buyer changed */
  lines: OrderLine[];
  oneSizeUp: Record<string, number>;
  disabled?: boolean;
  onQty: (sku: string, delta: number) => void;
  onRemove: (sku: string) => void;
}) {
  const labels = r.charts?.map((c) => c.label) ?? [];
  const units = lines.reduce((a, o) => a + o.quantity, 0);
  return (
    <div>
      <ul aria-label="Order" className="grid gap-2 sm:grid-cols-2">
        {lines.map((o) => {
          const up = oneSizeUp[o.sku] ?? 0;
          const p = skuParts(o.sku, labels);
          const engineQty = r.order.find((x) => x.sku === o.sku)?.quantity;
          return (
            <li key={o.sku} className="flex items-center gap-3 rounded-md border bg-card p-2">
              <span
                className="font-display flex h-11 min-w-12 items-center justify-center rounded-sm bg-foreground px-2 text-lg font-bold text-background"
                aria-hidden
              >
                {p.size}
              </span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="sr-only">{o.sku}</span>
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
                {engineQty !== undefined && engineQty !== o.quantity && (
                  <span className="text-xs text-muted-foreground">
                    {o.quantity > engineQty ? `${o.quantity - engineQty} spare` : `${engineQty - o.quantity} short`} (
                    {engineQty} expected)
                  </span>
                )}
              </span>
              <span className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`One fewer ${o.sku}`}
                  disabled={disabled || o.quantity <= 1}
                  onClick={() => onQty(o.sku, -1)}
                >
                  <Minus />
                </Button>
                <span className="font-display w-8 text-center text-2xl font-semibold tabular-nums" aria-label={`${o.quantity} units`}>
                  {o.quantity}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`One more ${o.sku}`}
                  disabled={disabled}
                  onClick={() => onQty(o.sku, 1)}
                >
                  <Plus />
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className="text-muted-foreground"
                  aria-label={`Remove ${o.sku} from the order`}
                  title="Remove this size"
                  disabled={disabled || lines.length <= 1}
                  onClick={() => onRemove(o.sku)}
                >
                  <X />
                </Button>
              </span>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 flex items-baseline justify-between border-t-2 border-foreground pt-2">
        <span className="text-sm font-semibold">Units ordered</span>
        <span className="font-display text-2xl font-bold tabular-nums">{units}</span>
      </p>
    </div>
  );
}
