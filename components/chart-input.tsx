"use client";

import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import type { ExampleKey } from "@/components/example-buttons";
import { ExampleButtons } from "@/components/example-buttons";

interface Props {
  value: string;
  onChange: (text: string) => void;
  onExample: (key: ExampleKey) => void;
  onClear: () => void;
  disabled?: boolean;
  maxChars: number;
}

export function ChartInput({ value, onChange, onExample, onClear, disabled, maxChars }: Props) {
  const tooLong = value.length > maxChars;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1.5">
        <Label htmlFor="chart_text" className="text-base font-semibold">
          Size chart
        </Label>
        <p id="chart-help" className="text-xs text-muted-foreground">
          Use the chart for the wearer&apos;s body measurements, not the garment&apos;s. Inches or cm.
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
      <div className="flex flex-wrap items-center gap-2">
        <ExampleButtons onExample={onExample} disabled={disabled} />
        <Button type="button" variant="ghost" size="sm" onClick={onClear} disabled={disabled || !value}>
          Clear
        </Button>
      </div>
    </div>
  );
}
