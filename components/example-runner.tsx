"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import type { PlanResponse } from "@/lib/pipeline";

// Phase 3 thin slice: one example button → order table + headline. The full UI is Phase 4.

export const DEMO_CREW = { headcount: 35, pct_women: 60, age_min: 22, age_max: 55, max_skus: 5 };

export function ExampleRunner({ chartText }: { chartText: string }) {
  const [loading, setLoading] = useState(false);
  const [res, setRes] = useState<PlanResponse | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  async function run() {
    setLoading(true);
    setFailed(null);
    setRes(null);
    try {
      const r = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ crew: DEMO_CREW, chart_text: chartText }),
      });
      setRes((await r.json()) as PlanResponse);
    } catch {
      setFailed("Couldn't reach CrewFit. Please try again.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <section className="flex flex-col gap-6 rounded-lg border bg-card p-6">
      <div className="flex flex-col gap-2">
        <p className="text-sm text-muted-foreground">
          Example: 35 people, 60% women, ages 22–55, up to 5 SKUs, Carhartt men&apos;s coverall chart.
        </p>
        <div>
          <Button onClick={run} disabled={loading}>
            {loading ? "Reading the chart and building your order…" : "Try an example"}
          </Button>
        </div>
      </div>

      {failed && <p className="text-sm text-destructive">{failed}</p>}
      {res && <Result res={res} />}
    </section>
  );
}

function Result({ res }: { res: PlanResponse }) {
  if (res.status === "rejected") return <p className="text-sm">{res.reason}</p>;
  if (res.status === "unreadable") {
    return <p className="text-sm">Couldn&apos;t read this chart: {res.problems.map((p) => p.message).join(" ")}</p>;
  }
  if (res.status === "invalid_input") return <p className="text-sm">{res.errors.join("; ")}</p>;
  if (res.status === "error") return <p className="text-sm text-destructive">{res.message}</p>;

  const r = res.result;
  return (
    <div className="flex flex-col gap-4">
      <div>
        <p className="text-lg font-semibold">
          Covers about {r.covered_expected} of {r.crew.headcount} people ({r.covered_pct.all}%)
        </p>
        <p className="text-sm text-muted-foreground">
          about <strong>{r.covered_exact_expected}</strong> in their exact size +{" "}
          <strong>{r.covered_one_size_up_expected}</strong> one size up (plan a try-on)
          {r.covered_pct.women !== null && r.covered_pct.men !== null &&
            ` · women ${r.covered_pct.women}%, men ${r.covered_pct.men}%`}
        </p>
        {r.confidence.not_checked.length > 0 && (
          <p className="text-sm text-muted-foreground">Not checked: {r.confidence.not_checked.join(", ")}</p>
        )}
      </div>

      <table className="w-full max-w-sm text-sm">
        <thead>
          <tr className="border-b text-left">
            <th className="py-1 font-medium">SKU</th>
            <th className="py-1 text-right font-medium">Quantity</th>
          </tr>
        </thead>
        <tbody>
          {r.order.map((o) => (
            <tr key={o.sku} className="border-b">
              <td className="py-1">{o.sku}</td>
              <td className="py-1 text-right tabular-nums">{o.quantity}</td>
            </tr>
          ))}
          <tr>
            <td className="py-1 font-medium">Units ordered</td>
            <td className="py-1 text-right font-medium tabular-nums">{r.units_ordered}</td>
          </tr>
        </tbody>
      </table>

      <p className="text-sm">{res.explanation}</p>
      <p className="text-xs text-muted-foreground">
        Summary written by {res.explanation_source === "llm" ? "the model (numbers filled in by code)" : "a template"}.
      </p>
    </div>
  );
}
