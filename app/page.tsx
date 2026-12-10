import { readFileSync } from "node:fs";
import path from "node:path";
import { CrewFitApp } from "@/components/crewfit-app";

// The example charts (test fixtures, read on the server at build time).
const read = (name: string) => readFileSync(path.join(process.cwd(), "data/fixtures/charts", name), "utf8");
const EXAMPLES = {
  mens: read("carhartt_mens_coverall.txt"),
  womens: read("carhartt_womens_coverall.txt"),
  vest: read("cornerstone_csv407_vest.txt"),
  garment: read("test_garment_flat_synthetic.txt"),
};

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-6xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">CrewFit</h1>
        <p className="max-w-2xl text-muted-foreground">
          Turn a vendor&apos;s size chart into an order that fits your crew, and see who it leaves out.
        </p>
      </header>
      <CrewFitApp examples={EXAMPLES} />
      <footer className="border-t pt-4 text-xs text-muted-foreground">
        Body data: U.S. civilian adults (NHANES 2021–23), with chest and thigh predicted by a model trained on U.S. Army
        data (ANSUR II). Example charts are test copies of published vendor charts. DESIGNTK 530, Duke.
      </footer>
    </main>
  );
}
