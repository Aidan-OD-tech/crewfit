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
    <>
      {/* the one loud element: a reflective hi-vis band across the top, as on the gear itself */}
      <div className="hivis-band w-full" aria-hidden />
      <main className="mx-auto flex w-full max-w-[700px] flex-1 flex-col gap-6 px-4 pt-8 pb-12 sm:px-6 sm:pt-12">
        <header className="flex flex-col gap-6 pb-2 sm:gap-8">
          <div className="flex flex-col gap-4">
            <h1 className="font-display text-[36px] leading-none font-black tracking-[-0.03em] sm:text-[44px]">CrewFit</h1>
            <p className="font-display max-w-xl text-[20px] leading-[1.2] font-bold tracking-[-0.02em] sm:text-[24px]">
              Order PPE that fits your crew, before you&apos;ve measured anyone.
            </p>
            <p className="max-w-[60ch] text-[15px] leading-[1.6] text-ink-2">
              Coveralls and hi-vis vests are usually bought before the crew is hired, and sizing by guesswork leaves
              people in gear that doesn&apos;t fit, which is a safety problem as well as a waste. CrewFit reads a
              vendor&apos;s size chart, compares it with real U.S. body measurements for a crew like yours, and suggests
              which sizes to buy and how many. It also tells you who the order still leaves out.
            </p>
          </div>
          <ol className="grid gap-4 border-t-2 border-foreground pt-5 pb-3 sm:grid-cols-3 sm:gap-6">
            {STEPS.map((s, i) => (
              <li key={s.title} className="flex gap-3 sm:flex-col sm:gap-2">
                <span className="flex size-5 shrink-0 items-center justify-center bg-foreground text-[11px] font-bold text-background tabular-nums">
                  {i + 1}
                </span>
                <div className="flex flex-col gap-0.5">
                  <p className="text-sm font-semibold">{s.title}</p>
                  <p className="text-[13px] leading-[1.45] text-muted-foreground">{s.body}</p>
                </div>
              </li>
            ))}
          </ol>
        </header>
      <CrewFitApp examples={EXAMPLES} />
      <footer className="mt-2 flex flex-col gap-2 border-t pt-5 text-xs leading-[1.45] text-muted-foreground">
        <p>
          <span className="font-medium text-foreground">Where the numbers come from:</span> body measurements of U.S.
          adults from the CDC&apos;s{" "}
          <a className="underline underline-offset-2 hover:text-foreground focus-hivis" href="https://wwwn.cdc.gov/nchs/nhanes/" target="_blank" rel="noreferrer">
            NHANES survey
          </a>{" "}
          (2021–23). Chest, thigh and inseam, which NHANES doesn&apos;t measure, are predicted by a model trained on the
          U.S. Army&apos;s{" "}
          <a className="underline underline-offset-2 hover:text-foreground focus-hivis" href="https://www.openlab.psu.edu/ansur2/" target="_blank" rel="noreferrer">
            ANSUR II survey
          </a>
          . CrewFit simulates a crew like yours from these people; it never asks for anyone&apos;s real measurements.
          Open &ldquo;How this was worked out&rdquo; under a result for the details.
        </p>
        <p>Example charts are test copies of published vendor charts. DESIGNTK 530, Duke.</p>
      </footer>
      </main>
    </>
  );
}
