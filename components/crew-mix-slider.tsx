"use client";

import { Slider as SliderPrimitive } from "@base-ui/react/slider";

/**
 * Balanced crew-mix slider: the thumb splits one bar into men (left) and women (right).
 * The slider's own position is the men's share; the form (and the engine) only ever get
 * pct_women = 100 − men.
 */
export function CrewMixSlider({
  pctWomen,
  onChange,
  disabled,
  describedBy,
}: {
  pctWomen: number;
  onChange: (pctWomen: number) => void;
  disabled?: boolean;
  describedBy?: string;
}) {
  const women = Math.min(100, Math.max(0, Math.round(pctWomen)));
  const men = 100 - women;
  const spoken = `${men}% men, ${women}% women`;

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-baseline justify-between text-sm" aria-hidden>
        <span>
          Men <span className="font-semibold tabular-nums">{men}%</span>
        </span>
        <span>
          Women <span className="font-semibold tabular-nums">{women}%</span>
        </span>
      </div>
      <SliderPrimitive.Root
        value={men}
        min={0}
        max={100}
        step={1}
        disabled={disabled}
        thumbAlignment="edge"
        onValueChange={(v) => onChange(100 - (Array.isArray(v) ? v[0] : v))}
        className="w-full"
      >
        <SliderPrimitive.Control className="relative flex h-6 w-full touch-none items-center select-none data-disabled:opacity-50">
          {/* one neutral track: the readouts above say which side is which */}
          <SliderPrimitive.Track className="relative h-1.5 w-full grow rounded-full bg-track" />
          <SliderPrimitive.Thumb
            aria-label="Crew mix, men to women"
            aria-describedby={describedBy}
            getAriaValueText={() => spoken}
            className="block size-5 shrink-0 rounded-full border-2 border-foreground bg-card shadow-sm transition-[box-shadow] select-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-hidden"
          />
        </SliderPrimitive.Control>
      </SliderPrimitive.Root>
    </div>
  );
}
