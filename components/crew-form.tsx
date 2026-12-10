"use client";

import { Minus, Plus } from "lucide-react";
import { CrewMixSlider } from "@/components/crew-mix-slider";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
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

/** field labels: small, semibold, navy */
const LABEL = "text-[13px] leading-none font-semibold tracking-[0.01em]";

const numberProps = { type: "text", inputMode: "numeric" as const, autoComplete: "off", className: "tabular-nums" };

export function CrewForm({ draft, errors, onChange, disabled }: Props) {
  const pct = Number(draft.pct_women);
  const skus = Number(draft.max_skus);
  const ageError = errors.age_min ?? errors.age_max ?? errors.ages;

  return (
    <fieldset className="grid gap-5 sm:grid-cols-2 sm:gap-x-8" disabled={disabled}>
      <legend className="font-display text-[18px] leading-[1.25] font-extrabold tracking-[-0.015em] sm:text-[20px] mb-5">Your crew</legend>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="headcount" className={LABEL}>How many people</Label>
        <Input
          id="headcount"
          {...numberProps}
          className="w-28 tabular-nums"
          value={draft.headcount}
          aria-invalid={!!errors.headcount}
          aria-describedby={errors.headcount ? "headcount-err" : "headcount-help"}
          onChange={(e) => onChange("headcount", e.target.value)}
        />
        <p id="headcount-help" className="text-xs leading-[1.45] text-muted-foreground">
          5 to 500 people
        </p>
        <FieldError id="headcount-err" msg={errors.headcount} />
      </div>

      <div className="flex flex-col gap-1.5 sm:col-span-2" role="group" aria-labelledby="mix-label">
        <span id="mix-label" className={LABEL}>
          Crew mix
        </span>
        <CrewMixSlider
          pctWomen={Number.isFinite(pct) ? pct : 0}
          onChange={(w) => onChange("pct_women", String(w))}
          disabled={disabled}
          describedBy={errors.pct_women ? "mix-help pct-err" : "mix-help"}
        />
        <p id="mix-help" className="text-xs leading-[1.45] text-muted-foreground">
          Drag to set the share of women and men. Arrow keys move it by 1%.
        </p>
        <FieldError id="pct-err" msg={errors.pct_women} />
      </div>

      <div className="flex flex-col gap-1.5">
        <span className={LABEL} id="ages-label">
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
        <p id="ages-help" className="text-xs leading-[1.45] text-muted-foreground">
          Between 18 and 65
        </p>
        <FieldError id="ages-err" msg={ageError} />
      </div>

      <div className="flex flex-col gap-1.5">
        <Label htmlFor="max_skus" className={LABEL}>Most sizes you&apos;ll stock (SKUs)</Label>
        <div className="inline-flex self-start">
          <Button
            type="button"
            variant="outline"
            aria-label="One fewer SKU"
            className="size-11 bg-secondary hover:bg-background sm:size-10"
            disabled={disabled || !(skus > 1)}
            onClick={() => onChange("max_skus", String(Math.max(1, (Number.isFinite(skus) ? skus : 2) - 1)))}
          >
            <Minus />
          </Button>
          <Input
            id="max_skus"
            {...numberProps}
            className="-ml-px h-11 w-14 text-center tabular-nums sm:h-10"
            value={draft.max_skus}
            aria-invalid={!!errors.max_skus}
            aria-describedby={errors.max_skus ? "skus-err" : "skus-help"}
            onChange={(e) => onChange("max_skus", e.target.value)}
          />
          <Button
            type="button"
            variant="outline"
            aria-label="One more SKU"
            className="-ml-px size-11 bg-secondary hover:bg-background sm:size-10"
            disabled={disabled || !(skus < 10)}
            onClick={() => onChange("max_skus", String(Math.min(10, (Number.isFinite(skus) ? skus : 0) + 1)))}
          >
            <Plus />
          </Button>
        </div>
        <p id="skus-help" className="text-xs leading-[1.45] text-muted-foreground">
          1 to 10. A SKU is one size in one length, e.g. L · Short.
        </p>
        <FieldError id="skus-err" msg={errors.max_skus} />
      </div>
    </fieldset>
  );
}
