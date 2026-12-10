import sample from "@/data/fixtures/crews/expected/01_demo_mixed_crew_mens_coverall.json";

// The sample is the engine's committed result for the demo case (data/fixtures/crews/expected/01).
const f = sample.facts;

/** Before the first run: a sample of what the result looks like (the how-it-works steps are in the page header). */
export function EmptyState() {
  return (
    <figure className="flex flex-col gap-2 rounded-md border-2 border-dashed border-border bg-transparent p-5">
        <figcaption className="text-xs font-medium text-muted-foreground">
          What you&apos;ll get (a sample from the example crew)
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
  );
}
