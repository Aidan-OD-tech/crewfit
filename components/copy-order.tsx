"use client";

import { Check, Copy } from "lucide-react";
import { useState } from "react";
import { Disclosure } from "@/components/disclosure";
import { Button } from "@/components/ui/button";
import type { OkResult } from "@/lib/engine/types";
import { orderAsText, orderAsTsv } from "@/lib/ui/order-text";

type Kind = "text" | "sheet";

/** The order as plain text, with buttons to copy it for an email or a spreadsheet. */
export function CopyOrder({ r, order = r.order }: { r: OkResult; order?: OkResult["order"] }) {
  const [copied, setCopied] = useState<Kind | null>(null);
  const text = orderAsText(r, order);

  async function copy(kind: Kind) {
    const value = kind === "text" ? text : orderAsTsv(r, order);
    try {
      await navigator.clipboard.writeText(value);
      setCopied(kind);
      setTimeout(() => setCopied((k) => (k === kind ? null : k)), 2000);
    } catch {
      // clipboard blocked (e.g. not https): the text stays selectable below
      setCopied(null);
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="lg" className="px-4" onClick={() => copy("text")}>
          {copied === "text" ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied === "text" ? "Copied" : "Copy order"}
        </Button>
        <Button type="button" size="lg" variant="outline" className="px-4" onClick={() => copy("sheet")}>
          {copied === "sheet" ? <Check aria-hidden /> : <Copy aria-hidden />}
          {copied === "sheet" ? "Copied" : "Copy for a spreadsheet"}
        </Button>
        <span className="text-xs text-muted-foreground" aria-live="polite">
          {copied ? "Paste it into an email to your supplier or a purchase request." : ""}
        </span>
      </div>
      <Disclosure title="See it as text" flat>
        <pre
          aria-label="Order as plain text"
          className="rounded-md border bg-muted/50 p-3 font-mono text-xs leading-relaxed whitespace-pre-wrap select-all"
        >
          {text}
        </pre>
      </Disclosure>
    </div>
  );
}
