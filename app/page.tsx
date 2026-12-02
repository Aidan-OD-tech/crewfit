import { readFileSync } from "node:fs";
import path from "node:path";
import { ExampleRunner } from "@/components/example-runner";

// Phase 3 thin slice. The full page (inputs, left-out layer, confidence, trace) arrives in Phase 4.
const EXAMPLE_CHART = readFileSync(
  path.join(process.cwd(), "data/fixtures/charts/carhartt_mens_coverall.txt"),
  "utf8",
);

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">CrewFit</h1>
        <p className="text-muted-foreground">
          Turn a vendor&apos;s size chart into an order that fits your crew, and see who it leaves out.
        </p>
      </header>
      <ExampleRunner chartText={EXAMPLE_CHART} />
    </main>
  );
}
