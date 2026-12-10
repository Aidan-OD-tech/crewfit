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

/** − / + / × on a size tag: square, bordered on hover, 40px on touch screens */
const QTY_BTN = "size-10 border-transparent hover:border-foreground hover:bg-secondary sm:size-8";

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
      <ul aria-label="Order" className="grid grid-cols-1 gap-2.5">
        {lines.map((o) => {
          const up = oneSizeUp[o.sku] ?? 0;
          const p = skuParts(o.sku, labels);
          const engineQty = r.order.find((x) => x.sku === o.sku)?.quantity;
          return (
            <li key={o.sku} className="flex flex-wrap items-center gap-x-3 gap-y-1 border border-l-4 border-foreground bg-[#fcfcfb] p-2 sm:flex-nowrap sm:p-2.5">
              <span
                className="font-display flex h-12 w-14 shrink-0 items-center justify-center bg-foreground text-[18px] font-black tracking-[-0.02em] text-background"
                aria-hidden
              >
                {p.size}
              </span>
              <span className="flex min-w-[9rem] flex-1 flex-col">
                <span className="sr-only">{o.sku}</span>
                <span className="text-sm font-bold tracking-[0.04em] uppercase" aria-hidden>
                  {[p.cut, p.length].filter(Boolean).join(", ") || "One length"}
                </span>
                {up >= 0.5 && (
                  <span
                    className="flex items-center gap-1.5 text-[11px] font-medium text-status-covered"
                    title={`About ${one(up)} of the people on this line wear it one size up`}
                  >
                    <span className="inline-block size-1.5 shrink-0 bg-status-covered" aria-hidden />
                    includes one size up
                  </span>
                )}
                {engineQty !== undefined && engineQty !== o.quantity && (
                  <span className="text-[11px] font-medium text-muted-foreground tabular-nums">
                    {o.quantity > engineQty ? `${o.quantity - engineQty} spare` : `${engineQty - o.quantity} short`} (
                    {engineQty} expected)
                  </span>
                )}
              </span>
              <span className="ml-auto flex shrink-0 items-center">
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className={QTY_BTN}
                  aria-label={`One fewer ${o.sku}`}
                  disabled={disabled || o.quantity <= 1}
                  onClick={() => onQty(o.sku, -1)}
                >
                  <Minus />
                </Button>
                <span className="font-display w-9 text-center text-[26px] leading-none font-black tabular-nums" aria-label={`${o.quantity} units`}>
                  {o.quantity}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon-sm"
                  className={QTY_BTN}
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
                  className={`${QTY_BTN} ml-1 border-l-border text-muted-foreground hover:text-status-warning`}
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
      <p className="mt-4 flex items-baseline justify-between border-t-2 border-foreground pt-3">
        <span className="text-[13px] font-bold tracking-[0.04em] text-ink-2 uppercase">Units ordered</span>
        <span className="font-display text-2xl font-black tabular-nums">{units}</span>
      </p>
    </div>
  );
}
