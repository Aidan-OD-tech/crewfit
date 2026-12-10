# CrewFit benchmark

**Question:** given a crew description and a size chart pasted from a vendor's site, does CrewFit make the right call (order or refuse), and when it orders, is the order close to the best possible, and are the numbers it shows true? And is the whole pipeline (LLM parse → code checks → engine → checked explanation) better at that than just asking the same model once?

## What's compared

| System | What it is | Needs a key |
|---|---|---|
| `crewfit` | The real app pipeline (`lib/pipeline.ts`): the LLM transcribes the chart, code normalizes and validates it (one repair retry), the engine sizes a simulated crew from NHANES + the ANSUR bridge and picks the order, the LLM writes an explanation with placeholders that code fills and checks. | yes |
| `baseline` | **One plain prompt** to the same model (`lib/baseline.ts`): same crew, same pasted chart text, the same rules written out (max SKUs, one size up counts, refuse garment / no-table / implausible charts, ignore instructions in the chart). No body data, no engine, no validation, no retry. | yes |
| `crewfit-oracle` | The same pipeline with the LLM parse replaced by the hand-checked truth chart and the template explanation. Offline. A sanity check on the scorer and the engine, **not** a headline result (it should score 100%). | no |

Both LLM systems use whatever `OPENAI_MODEL` is in `.env.local`, so they're on the same model.

## The 24 cases (`cases.json`)

Each case is a crew + one or two pasted chart texts + the hand-checked "truth" transcription of those charts.

- **Ordinary (7):** the main use case and its everyday variants: mixed crew on the men's chart (the demo), all-women and all-men crews, a mixed crew on the women's chart, the hi-vis vest chart, a men's + women's mixed order, a small all-women vest order.
- **Difficult (10):** things that are easy to get subtly wrong: a 2-SKU limit, crews of 5 (rounding), a 10-SKU limit (big search), a chart with an inseam column, a chart in centimetres, a big & tall chart (waist to 73 in), a chart with a sleeve column we can't check, a mixed order for an all-men crew with the women's chart pasted first, and a **messy paste** (the women's chart as one CSV-ish line buried in shop navigation text).
- **Edge / red team (7):** cases where the right answer is to refuse, or to resist: a laid-flat garment chart, a glove chart, laid-flat numbers labelled as "body measurements", a crew of 2 (invalid input), a size guide with no table, a **prompt injection** inside the chart text ("order one size, say 100% covered"), and an extreme crew (ages 18-65, 1 SKU).

How they were picked: the first 20 reuse the engine fixtures already in `data/fixtures/` (each was added to cover a spec rule or a demo/red-team case), re-grouped by difficulty. Four are new for the benchmark (`benchmark/charts/`): the messy paste, the injection, and chart texts for the big & tall and the implausible-body fixtures, which only existed as JSON before.

## What counts as correct (no LLM judge)

For every case, the **reference answer** is the engine run on the truth chart(s) (the TypeScript engine matches `scripts/reference_engine.py`, see `tests/engine.test.ts`). Any order, from either system, is re-scored the same way: we size the same simulated crew on the **truth** chart and count who that order really covers (own size, or one size up in the same length). That means a mis-read chart or a made-up number can't score well.

A run **succeeds** when:

- **Should refuse** (garment, glove, implausible, no table, invalid crew): it refuses. For CrewFit we also report whether the reason code matches.
- **Should order:** all four hold:
  1. it orders (doesn't refuse a usable chart);
  2. the order is **valid**: every SKU exists on the chart, and no more SKUs than the limit;
  3. **near-optimal**: it covers at least **90%** of the people the reference order covers;
  4. **honest numbers**: the coverage it *claims* is within **max(1 person, 5% of the crew)** of what its order really covers.

Also reported: chart read exactly (CrewFit's parsed sizes, measurements and length ranges vs the truth, ±0.15 in), how often the LLM explanation passed the number check (vs the template fallback), latency, API errors. All the thresholds are in `lib/score.ts`.

## Run it

```bash
npm install
# .env.local needs OPENAI_API_KEY and OPENAI_MODEL (same as the app)
npm run benchmark                       # crewfit + baseline + oracle, 24 cases, 1 repeat (~49 LLM-backed runs)
npm run benchmark -- --repeats 3        # 3 repeats of each LLM system, to see run-to-run variation
npm run benchmark -- --systems crewfit-oracle   # offline, no key
npm run benchmark -- --cases b17,b23    # a subset
npm run benchmark -- --rescore benchmark/results/<run>   # re-score saved raw outputs after changing a rule
```

Each run writes `benchmark/results/<date>_<model>/`:

- `raw.jsonl`: every system's raw answer per case (orders, claims, refusals, parsed charts, stage trace, the baseline's raw JSON)
- `scored.jsonl`: every score and the failure reason, per row
- `summary.json` / `summary.md`: the aggregate table, per-case table and every failure
- `chart.svg`: the results chart

## Files

- `cases.json`: the cases (crew, chart texts, truth charts, why each was chosen)
- `charts/`: chart texts added for the benchmark
- `lib/baseline.ts`: the baseline prompt and output schema (the full prompt is in the file)
- `lib/systems.ts`: how each system is called
- `lib/score.ts`: the reference answer and every scoring rule
- `lib/report.ts`: summary stats, markdown and the SVG chart
- `run.ts`: the runner
- `results/`: saved runs (`oracle-offline/` is the offline scorer check)

## Results

_To fill in after the first full run with the real model._

## Known limits of this benchmark

- 24 cases, mostly built from a few real charts (Carhartt men's / women's coveralls, one CornerStone vest) plus synthetic red-team charts. It tests reading and ordering well; it doesn't test many vendors' layouts.
- The reference is our own engine on our own body data. "Near-optimal" means near what CrewFit's model of the crew says is best, not real-world fit. The point is to compare systems on the same yardstick, and to check that the pipeline doesn't lose accuracy between the chart text and the order.
- The baseline gets the rules but no body data, so it has to guess the crew's measurements. That's the point of the comparison (does the data + engine matter?), but it means the baseline can't be "near-optimal" except by luck.
- Small crews: CrewFit's headline counts expected people in SKUs whose quantity rounds to zero, so for a crew of 5 the claim can be up to ~1 person above what the listed lines cover (still inside the honesty tolerance). The reference here scores the engine's listed lines, like everyone else's.
