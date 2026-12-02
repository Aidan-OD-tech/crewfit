import sample from "@/data/fixtures/crews/expected/01_demo_mixed_crew_mens_coverall.json";
import type { ExampleKey } from "@/components/example-buttons";
import { ExampleButtons } from "@/components/example-buttons";

const STEPS = [
  {
    title: "Describe your crew",
    body: "How many people, the share of women, their ages, and how many SKUs you'll stock.",
  },
  { title: "Paste the vendor's size chart", body: "The body-size chart from their website, in inches or cm." },
  { title: "Get an order", body: "Which sizes to buy and how many, who it fits, and who it still leaves out." },
];

// The sample is the engine's committed result for the demo case (data/fixtures/crews/expected/01).
const f = sample.facts;

/** Before the first run: three steps, a sample of the output, and the examples. */
export function EmptyState({ onExample }: { onExample: (k: ExampleKey) => void }) {
  return (
    <div className="flex flex-col gap-6 rounded-lg border bg-card p-6">
      <ol className="flex flex-col gap-4">
        {STEPS.map((s, i) => (
          <li key={s.title} className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
              {i + 1}
            </span>
            <div>
              <p className="text-sm font-semibold">{s.title}</p>
              <p className="text-sm text-muted-foreground">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>

      <figure className="flex flex-col gap-2 rounded-md border border-dashed bg-background p-4">
        <figcaption className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
          What you get (sample)
        </figcaption>
        <p className="text-sm font-semibold">
          This order fits about {f.covered_people} of {f.headcount} people
        </p>
        <p className="text-sm">
          {f.exact_people} in their exact size and {f.one_size_up_people} one size up (plan a try-on)
        </p>
        <p className="text-sm text-muted-foreground">
          {sample.order
            .slice(0, 3)
            .map((o) => `${o.sku}: ${o.quantity}`)
            .join(" · ")}{" "}
          · …
        </p>
        <p className="text-sm text-muted-foreground">
          Left out: about {f.top_outside_reason_people} {f.top_outside_reason} ({f.shortest_length_starts})
        </p>
      </figure>

      <div className="flex flex-col gap-2">
        <p className="text-sm font-medium">No chart handy? Try one:</p>
        <div className="flex flex-wrap gap-2">
          <ExampleButtons onExample={onExample} />
        </div>
      </div>
    </div>
  );
}
