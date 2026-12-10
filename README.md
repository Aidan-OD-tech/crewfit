# CrewFit

**Turn a vendor's size chart into an order that fits your crew, and see who it leaves out.**

CrewFit is for people who buy PPE and workwear in bulk (safety managers, lab managers). Describe your crew, paste the vendor's body-size chart, and set how many different SKUs you're willing to order. CrewFit suggests an order that covers as much of the crew as possible, then shows who it still leaves out, why, and which extra SKU would help most.

It's built on U.S. civilian body measurements (NHANES 2021–23), with a regression model trained on U.S. Army data (ANSUR II) filling in measurements the civilian survey doesn't take. An LLM reads messy size charts and explains the results; every number comes from code.

DESIGNTK 530 final project, Duke University · Aidan O'Driscoll

## Status
Working app: https://crewfit-theta.vercel.app. Build log and open issues: `docs/progress.md`.

## Repo map
- `CLAUDE.md`: instructions for coding agents (start here)
- `app/`, `components/`, `lib/`: the Next.js app (sizing and order engine in `lib/engine/`, LLM steps in `lib/llm/`, pipeline in `lib/pipeline.ts`)
- `tests/`: Vitest suite (`npm test`)
- `docs/`: brief, spec, architecture, design, build plan, progress, backlog
- `data/`: prepared data, charts, test fixtures (see `data/README.md`)
- `scripts/reference_engine.py`: reference implementation of the sizing and order engine
- `notebooks/`: data bridge (01) and coverall chart analysis (02)

## Setup
```bash
npm install
cp .env.example .env.local   # add your OpenAI key
npm run dev
```
Reference engine: `pip install -r scripts/requirements.txt && python3 scripts/reference_engine.py`
