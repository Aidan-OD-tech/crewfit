"use client";

import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Slider } from "@/components/ui/slider";
import type { CrewDraft, CrewErrors, CrewField } from "@/lib/ui/format";

interface Props {
  draft: CrewDraft;
  errors: CrewErrors;
  onChange: (field: CrewField, value: string) => void;
  disabled?: boolean;
}

function FieldError({ id, msg }: { id: string; msg?: string }) {
  if (!msg) return null;
  return (
    <p id={id} className="text-xs text-destructive" role="alert">
      {msg}
    </p>
  );
}

const numberProps = { type: "text", inputMode: "numeric" as const, autoComplete: "off", className: "tabular-nums" };

export function CrewForm({ draft, errors, onChange, disabled }: Props) {
  const pct = Number(draft.pct_women);
  const sliderValue = Number.isFinite(pct) ? Math.min(100, Math.max(0, pct)) : 0;
  const skus = Number(draft.max_skus);
  const ageError = errors.age_min ?? errors.age_max ?? errors.ages;

  return (
    <fieldset className="flex flex-col gap-5" disabled={disabled}>
      <legend className="mb-4 text-base font-semibold">Your crew</legend>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="headcount">Headcount</Label>
        <Input
          id="headcount"
          {...numberProps}
          className="w-28 tabular-nums"
          value={draft.headcount}
          aria-invalid={!!errors.headcount}
          aria-describedby={errors.headcount ? "headcount-err" : "headcount-help"}
          onChange={(e) => onChange("headcount", e.target.value)}
        />
        <p id="headcount-help" className="text-xs text-muted-foreground">
          5 to 500 people
        </p>
        <FieldError id="headcount-err" msg={errors.headcount} />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="pct_women">Share of women</Label>
        <div className="flex items-center gap-4">
          <Slider
            aria-label="Share of women"
            className="flex-1"
            min={0}
            max={100}
            step={1}
            value={[sliderValue]}
            disabled={disabled}
            onValueChange={(v) => onChange("pct_women", String(Array.isArray(v) ? v[0] : v))}
          />
          <div className="flex items-center gap-1">
            <Input
              id="pct_women"
              {...numberProps}
              className="w-16 text-right tabular-nums"
              value={draft.pct_women}
              aria-invalid={!!errors.pct_women}
              aria-describedby={errors.pct_women ? "pct-err" : undefined}
              onChange={(e) => onChange("pct_women", e.target.value)}
            />
            <span className="text-sm text-muted-foreground">%</span>
          </div>
        </div>
        <FieldError id="pct-err" msg={errors.pct_women} />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className="text-sm leading-none font-medium" id="ages-label">
          Age range
        </span>
        <div className="flex items-center gap-2" role="group" aria-labelledby="ages-label">
          <Label htmlFor="age_min" className="sr-only">
            Youngest age
          </Label>
          <Input
            id="age_min"
            {...numberProps}
            className="w-20 tabular-nums"
            value={draft.age_min}
            aria-invalid={!!(errors.age_min || errors.ages)}
            aria-describedby="ages-help"
            onChange={(e) => onChange("age_min", e.target.value)}
          />
          <span className="text-sm text-muted-foreground">to</span>
          <Label htmlFor="age_max" className="sr-only">
            Oldest age
          </Label>
          <Input
            id="age_max"
            {...numberProps}
            className="w-20 tabular-nums"
            value={draft.age_max}
            aria-invalid={!!(errors.age_max || errors.ages)}
            aria-describedby="ages-help"
            onChange={(e) => onChange("age_max", e.target.value)}
          />
          <span className="text-sm text-muted-foreground">years</span>
        </div>
        <p id="ages-help" className="text-xs text-muted-foreground">
          Between 18 and 65
        </p>
        <FieldError id="ages-err" msg={ageError} />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="max_skus">Most SKUs you&apos;ll order</Label>
        <div className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="One fewer SKU"
            disabled={disabled || !(skus > 1)}
            onClick={() => onChange("max_skus", String(Math.max(1, (Number.isFinite(skus) ? skus : 2) - 1)))}
          >
            <Minus />
          </Button>
          <Input
            id="max_skus"
            {...numberProps}
            className="w-14 text-center tabular-nums"
            value={draft.max_skus}
            aria-invalid={!!errors.max_skus}
            aria-describedby={errors.max_skus ? "skus-err" : "skus-help"}
            onChange={(e) => onChange("max_skus", e.target.value)}
          />
          <Button
            type="button"
            variant="outline"
            size="icon"
            aria-label="One more SKU"
            disabled={disabled || !(skus < 10)}
            onClick={() => onChange("max_skus", String(Math.min(10, (Number.isFinite(skus) ? skus : 0) + 1)))}
          >
            <Plus />
          </Button>
        </div>
        <p id="skus-help" className="text-xs text-muted-foreground">
          1 to 10. A SKU is one size in one length, e.g. L · Short.
        </p>
        <FieldError id="skus-err" msg={errors.max_skus} />
      </div>
    </fieldset>
  );
}
