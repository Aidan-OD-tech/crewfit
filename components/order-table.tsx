import { Badge } from "@/components/ui/badge";
import type { OkResult } from "@/lib/engine/types";
import { one } from "@/lib/ui/format";

/** Suggested order: SKU · quantity in size order, units total, one-size-up tags. */
export function OrderTable({ r, oneSizeUp }: { r: OkResult; oneSizeUp: Record<string, number> }) {
  return (
    <table className="w-full text-sm">
      <caption className="sr-only">Suggested order</caption>
      <thead>
        <tr className="border-b text-left text-xs text-muted-foreground">
          <th scope="col" className="py-2 font-medium">
            SKU (size · length)
          </th>
          <th scope="col" className="py-2 text-right font-medium">
            Quantity
          </th>
        </tr>
      </thead>
      <tbody>
        {r.order.map((o) => {
          const up = oneSizeUp[o.sku] ?? 0;
          return (
            <tr key={o.sku} className="border-b">
              <td className="py-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-medium">{o.sku}</span>
                  {up >= 0.5 && (
                    <Badge
                      variant="outline"
                      className="border-status-covered-up text-foreground"
                      title={`About ${one(up)} of the people on this line wear it one size up`}
                    >
                      includes one size up
                    </Badge>
                  )}
                </div>
              </td>
              <td className="py-2 text-right tabular-nums">{o.quantity}</td>
            </tr>
          );
        })}
      </tbody>
      <tfoot>
        <tr>
          <td className="py-2 font-semibold">Units ordered</td>
          <td className="py-2 text-right font-semibold tabular-nums">{r.units_ordered}</td>
        </tr>
      </tfoot>
    </table>
  );
}
