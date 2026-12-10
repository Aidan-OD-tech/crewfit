# CrewFit

**Turn a vendor's size chart into an order that fits your crew, and see who it leaves out.**

**Try it: https://crewfit-theta.vercel.app** (no sign-in, no key needed; click one of the "Try" examples)

CrewFit is for people who buy PPE and workwear in bulk (safety managers, lab managers). Describe your crew, paste the vendor's body-size chart, and set how many different SKUs you're willing to stock. CrewFit suggests an order that covers as much of the crew as possible, says how many people get their exact size and how many get one size up, then shows who it still leaves out, why, and which extra SKU would help most.

It's built on U.S. civilian body measurements (NHANES 2021–23), with a regression model trained on U.S. Army data (ANSUR II) filling in measurements the civilian survey doesn't take (chest, thigh, inseam). An LLM reads messy size charts and explains the results; every number comes from code.

DESIGNTK 530 final project, Duke University · Aidan O'Driscoll

## What it does
- **Coveralls and hi-vis vests**, or any body-size chart that uses supported measurements (chest/bust, waist, hip, thigh, inseam, height, weight), in inches or centimetres.
- **One chart or two:** paste a men's and a women's chart and CrewFit sizes everyone on both, then picks the best mix of SKUs from both lists (a women's cut is only offered to women).
- **An order you can use:** copy it as text for an email or as rows for a spreadsheet, or **edit it** (+/− units, add a suggested size, remove a line, reset). Edited orders are re-scored by the engine, so the numbers stay true.
- **Honest failures:** laid-flat garment charts, gloves, impossible numbers and text with no size table get a clear message and no order. Instructions hidden in the chart text are treated as data and ignored.
- **"How this was worked out"** shows every pipeline step, the chart as it was read, and the model's validation numbers.

## How it works
![CrewFit system diagram](docs/system-diagram.png)

1. **LLM (chart reader):** the pasted chart text goes to the OpenAI API with a strict JSON schema. The model only transcribes sizes and ranges.
2. **Agent pipeline:** code normalizes units, validates the chart (reject, or one repair retry with the problems listed), simulates the crew from NHANES, sizes everyone, chooses the order and works out who's left out. The LLM then writes a summary with named placeholders, and code fills in every number and rejects any draft with a digit of its own (template fallback). Every step is logged and shown in the app.
3. **Traditional ML:** a ridge regression bridge, trained offline on ANSUR II, predicts measurements NHANES lacks. Held-out error: chest MAE 2.54 cm (R² 0.90), inseam MAE 1.89 cm (R² 0.79).

Details: `docs/architecture.md` (diagram source, API contract), `docs/spec.md` (rules and guardrails).

## Benchmark
27 cases (ordinary, difficult, red team) × 3 runs on the real model, scored by rules (no LLM judge) against a one-prompt baseline on the same model. **CrewFit 100% task success vs 37% for the baseline**; the baseline makes the right order-or-refuse call but its coverage claims are off by 5.1 people on average.

Design, scoring rules, results chart, failure cases, what the 100% does and doesn't mean, and next steps: **[`benchmark/README.md`](benchmark/README.md)**. Raw and scored results are in `benchmark/results/`.

```bash
npm run benchmark                              # needs the OpenAI key (see Run it locally)
npm run benchmark -- --systems crewfit-oracle  # offline scorer check, no key
```

## Data
- **Sources:** [CDC NHANES 2021–23](https://wwwn.cdc.gov/nchs/nhanes/continuousnhanes/default.aspx?Cycle=2021-2023) (body measures `BMX_L`, demographics `DEMO_L`) and [U.S. Army ANSUR II](https://www.openlab.psu.edu/ansur2/) (2012 public release). Raw files are in `data/source/`.
- **Documentation:** [`data/README.md`](data/README.md) lists every file, column and unit, plus the limitations; `data/data_dictionary.json` has the column definitions.
- **Prepared data:** `data/bridged_adults.csv` (4,232 NHANES adults aged 18–65 with predicted measurements), `data/model_metrics.json` (held-out validation), `data/heldout_residuals.csv`.
- **Processing and training code:** `notebooks/01_data_bridge.ipynb` (cleaning, bridge model, validation; writes the prepared data) and `notebooks/02_coverall_charts.ipynb` (men's vs women's coverall analysis). To re-run them locally, point them at the raw data: `SIZEBRIDGE_DATA=data/source SIZEBRIDGE_OUT=outputs jupyter nbconvert --to notebook --execute notebooks/01_data_bridge.ipynb` (needs numpy, pandas, scikit-learn, matplotlib); notebook 02 reads the prepared data, so use `SIZEBRIDGE_DATA=data` for it. The outputs reproduce the committed files byte for byte. They also run in Google Colab (they ask for the files).

## Run it locally
You need **Node 24** (Node 22+ works) and **your own OpenAI API key**. The key isn't included; the live app above uses the author's.

```bash
npm install
cp .env.example .env.local
# in .env.local:
#   OPENAI_API_KEY=sk-...           your key
#   OPENAI_MODEL=gpt-6.2-sol        the model used for the live app and the benchmark;
#                                   any model that supports structured outputs (JSON schema) should work
npm run dev                         # http://localhost:3000
```

Checks: `npm run lint`, `npm run typecheck`, `npm test` (the real-model tests are skipped without a key).

Reference engine (Python, regenerates the expected test results): `pip install -r scripts/requirements.txt && python3 scripts/reference_engine.py`

## Repo map
- `app/`, `components/`, `lib/`: the Next.js app (sizing and order engine in `lib/engine/`, LLM steps in `lib/llm/`, pipeline in `lib/pipeline.ts`, API routes `app/api/plan` and `app/api/rescore`)
- `benchmark/`: cases, baseline, scoring, runner and results
- `tests/`: Vitest suite
- `data/`: raw and prepared data, charts, test fixtures
- `notebooks/`: data bridge (01) and coverall chart analysis (02)
- `scripts/reference_engine.py`: reference implementation of the engine
- `docs/`: brief, spec, architecture and diagram, design, build plan, progress log (`docs/progress.md`, with every decision and the demo-day feedback), backlog
- `CLAUDE.md`: instructions for coding agents
