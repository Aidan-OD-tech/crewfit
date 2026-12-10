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
        <CollapsibleTrigger className="group -mx-2 flex min-h-9 items-center gap-1.5 px-2 py-1 text-left text-[13px] font-semibold text-ink-2 transition-colors ease-tool outline-none hover:text-foreground focus-hivis">
          {title}
          <ChevronDown className="size-4 shrink-0 transition-transform duration-150 ease-tool group-data-[panel-open]:rotate-180" aria-hidden />
        </CollapsibleTrigger>
        <CollapsibleContent className="pt-2">{children}</CollapsibleContent>
      </Collapsible>
    );
  }
  return (
    <Collapsible className="border bg-card transition-colors ease-tool hover:border-foreground has-[[data-panel-open]]:border-foreground">
      <CollapsibleTrigger className="group flex min-h-14 w-full items-center justify-between gap-3 px-5 py-4 text-left outline-none focus-hivis sm:px-7">
        <span className="flex flex-col">
          <span className="font-display text-base font-bold">{title}</span>
          {hint && <span className="text-xs leading-[1.45] text-muted-foreground">{hint}</span>}
        </span>
        <ChevronDown
          className="size-4 shrink-0 text-muted-foreground transition-transform duration-150 ease-tool group-data-[panel-open]:rotate-180"
          aria-hidden
        />
      </CollapsibleTrigger>
      <CollapsibleContent className="px-5 pb-6 sm:px-7">{children}</CollapsibleContent>
    </Collapsible>
  );
}
