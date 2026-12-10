"use client";

import { ChevronDown } from "lucide-react";
import type { ReactNode } from "react";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";

/** A collapsible section with a full-width header button. */
export function Disclosure({
  title,
  hint,
  children,
  flat,
}: {
  title: string;
  hint?: string;
  children: ReactNode;
  /** flat: sits inside another card, so no border or surface of its own and a quieter title */
  flat?: boolean;
}) {
  if (flat) {
    return (
      <Collapsible>
        <CollapsibleTrigger className="group -mx-2 flex items-center gap-1.5 rounded-md px-2 py-1 text-left text-sm font-medium text-muted-foreground outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50">
          {title}
          <ChevronDown className="size-4 shrink-0 transition-transform group-data-[panel-open]:rotate-180" aria-hidden />
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-2">{children}</CollapsibleContent>
      </Collapsible>
    );
  }
  return (
    <Collapsible className="rounded-md border bg-card">
      <CollapsibleTrigger className="group flex w-full items-center justify-between gap-3 rounded-lg px-5 py-4 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
        <span className="flex flex-col">
          <span className="font-display text-base font-bold">{title}</span>
          {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
        </span>
        <ChevronDown
          className="size-4 shrink-0 text-muted-foreground transition-transform group-data-[panel-open]:rotate-180"
          aria-hidden
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="px-5 pb-5">{children}</CollapsibleContent>
    </Collapsible>
  );
}
