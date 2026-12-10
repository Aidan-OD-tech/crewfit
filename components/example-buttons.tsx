"use client";

import { Button } from "@/components/ui/button";

export type ExampleKey = "mens" | "womens" | "mixed" | "vest" | "garment";

/** label + what it loads (the description is for readers of the code) */
export const EXAMPLES: { key: ExampleKey; label: string; title: string }[] = [
  { key: "mens", label: "Try an example", title: "Carhartt men's coverall chart with the demo crew" },
  { key: "womens", label: "Try the women's chart", title: "Carhartt women's coverall chart, same crew" },
  { key: "mixed", label: "Try men's + women's", title: "Both Carhartt coverall charts in one order, same crew" },
  { key: "vest", label: "Try a safety vest", title: "CornerStone hi-vis vest chart (body chest only), same crew" },
  { key: "garment", label: "Try a laid-flat chart", title: "A garment chart measured laid flat (should be refused)" },
];

export function ExampleButtons({ onExample, disabled }: { onExample: (k: ExampleKey) => void; disabled?: boolean }) {
  return (
    <>
      {EXAMPLES.map((e) => (
        <Button
          key={e.key}
          type="button"
          variant="outline"
          size="sm"
          className="min-h-9 border-border px-2.5 text-xs text-foreground sm:min-h-8"
          disabled={disabled}
          onClick={() => onExample(e.key)}
        >
          {e.label}
        </Button>
      ))}
    </>
  );
}
