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

const STEPS = [
  { title: "Describe your crew", body: "Headcount, the share of women, ages, and how many sizes you'll stock." },
  { title: "Paste the vendor's size chart", body: "The body-size chart from their website, in inches or cm." },
  { title: "Copy the order", body: "Which sizes to buy and how many, ready to send to your supplier." },
];

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-8 px-4 py-8 sm:px-6 sm:py-12">
      <header className="flex flex-col gap-4">
        <div className="flex flex-col gap-2">
          <h1 className="text-3xl font-semibold tracking-tight">CrewFit</h1>
          <p className="text-lg font-medium">Order PPE that fits your crew, before you&apos;ve measured anyone.</p>
          <p className="text-muted-foreground">
            Coveralls and hi-vis vests are usually bought before the crew is hired, and sizing by guesswork leaves
            people in gear that doesn&apos;t fit, which is a safety problem as well as a waste. CrewFit reads a
            vendor&apos;s size chart, compares it with real U.S. body measurements for a crew like yours, and suggests
            which sizes to buy and how many. It also tells you who the order still leaves out.
          </p>
        </div>
        <ol className="grid gap-3 sm:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title} className="flex gap-3 rounded-lg border bg-card p-3">
              <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                {i + 1}
              </span>
              <div>
                <p className="text-sm font-semibold">{s.title}</p>
                <p className="text-xs text-muted-foreground">{s.body}</p>
              </div>
            </li>
          ))}
        </ol>
      </header>
      <CrewFitApp examples={EXAMPLES} />
      <footer className="flex flex-col gap-2 border-t pt-4 text-xs text-muted-foreground">
        <p>
          <span className="font-medium text-foreground">Where the numbers come from:</span> body measurements of U.S.
          adults from the CDC&apos;s{" "}
          <a className="underline underline-offset-2 hover:text-foreground" href="https://wwwn.cdc.gov/nchs/nhanes/" target="_blank" rel="noreferrer">
            NHANES survey
          </a>{" "}
          (2021–23). Chest, thigh and inseam, which NHANES doesn&apos;t measure, are predicted by a model trained on the
          U.S. Army&apos;s{" "}
          <a className="underline underline-offset-2 hover:text-foreground" href="https://www.openlab.psu.edu/ansur2/" target="_blank" rel="noreferrer">
            ANSUR II survey
          </a>
          . CrewFit simulates a crew like yours from these people; it never asks for anyone&apos;s real measurements.
          Open &ldquo;How this was worked out&rdquo; under a result for the details.
        </p>
        <p>Example charts are test copies of published vendor charts. DESIGNTK 530, Duke.</p>
      </footer>
    </main>
  );
}
