"use client";

import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import type { ExampleKey } from "@/components/example-buttons";
import { ExampleButtons } from "@/components/example-buttons";

interface Props {
  value: string;
  onChange: (text: string) => void;
  /** optional second chart for a mixed order (e.g. the women's cut); null = not shown */
  second: string | null;
  onSecondChange: (text: string | null) => void;
  onExample: (key: ExampleKey) => void;
  onClear: () => void;
  disabled?: boolean;
  maxChars: number;
}

export function ChartInput({
  value,
  onChange,
  second,
  onSecondChange,
  onExample,
  onClear,
  disabled,
  maxChars,
}: Props) {
  const tooLong = value.length > maxChars;
  const secondTooLong = (second ?? "").length > maxChars;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="chart_text" className="font-display text-xl font-bold">
          Vendor&apos;s size chart
        </Label>
        <p id="chart-help" className="text-xs text-muted-foreground">
          Copy the size table from the product page and paste it here. Use the chart of body measurements (chest, waist, height), not garment measurements. Inches or cm.
        </p>
      </div>
      <Textarea
        id="chart_text"
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(e.target.value)}
        placeholder="Paste the vendor's body-size chart (copied from their website)"
        aria-describedby={tooLong ? "chart-err" : "chart-help"}
        aria-invalid={tooLong}
        spellCheck={false}
        className="max-h-80 min-h-48 overflow-y-auto font-mono text-xs leading-relaxed"
      />
      {tooLong && (
        <p id="chart-err" className="text-xs text-destructive" role="alert">
          That&apos;s more than {maxChars.toLocaleString()} characters. Paste just the size table.
        </p>
      )}
      {second === null ? (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="self-start"
          onClick={() => onSecondChange("")}
          disabled={disabled}
        >
          + Add a second chart (e.g. the women&apos;s cut)
        </Button>
      ) : (
        <div className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between gap-2">
            <Label htmlFor="chart_text_2" className="text-sm font-semibold">
              Second chart
            </Label>
            <Button type="button" variant="ghost" size="sm" onClick={() => onSecondChange(null)} disabled={disabled}>
              Remove
            </Button>
          </div>
          <p id="chart-2-help" className="text-xs text-muted-foreground">
            The order can mix SKUs from both charts. Women can be sized on either; a women&apos;s chart is offered to women only.
          </p>
          <Textarea
            id="chart_text_2"
            value={second}
            disabled={disabled}
            onChange={(e) => onSecondChange(e.target.value)}
            placeholder="Paste a second body-size chart, e.g. the women's version of the same garment"
            aria-describedby={secondTooLong ? "chart-2-err" : "chart-2-help"}
            aria-invalid={secondTooLong}
            spellCheck={false}
            className="max-h-60 min-h-32 overflow-y-auto font-mono text-xs leading-relaxed"
          />
          {secondTooLong && (
            <p id="chart-2-err" className="text-xs text-destructive" role="alert">
              That&apos;s more than {maxChars.toLocaleString()} characters. Paste just the size table.
            </p>
          )}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2">
        <ExampleButtons onExample={onExample} disabled={disabled} />
        <Button type="button" variant="ghost" size="sm" onClick={onClear} disabled={disabled || (!value && !second)}>
          Clear
        </Button>
      </div>
    </div>
  );
}
