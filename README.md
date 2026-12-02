# CrewFit

**Turn a vendor's size chart into an order that fits your crew, and see who it leaves out.**

CrewFit is for people who buy PPE and workwear in bulk (safety managers, lab managers). Describe your crew, paste the vendor's body-size chart, and set how many different SKUs you're willing to order. CrewFit suggests an order that covers as much of the crew as possible, then shows who it still leaves out, why, and which extra SKU would help most.

It's built on U.S. civilian body measurements (NHANES 2021–23), with a regression model trained on U.S. Army data (ANSUR II) filling in measurements the civilian survey doesn't take. An LLM reads messy size charts and explains the results; every number comes from code.

DESIGNTK 530 final project, Duke University · Aidan O'Driscoll

## Status
Phase 0 (project setup) is done: a placeholder Next.js page using the design tokens. See `docs/progress.md`.

## Repo map
- `CLAUDE.md`: instructions for coding agents (start here)
- `docs/`: brief, spec, architecture, design, build plan, progress, backlog
- `data/`: prepared data, charts, test fixtures (see `data/README.md`)
- `scripts/reference_engine.py`: reference implementation of the sizing and order engine
- `notebooks/`: data bridge (01) and coverall chart analysis (02)

## Setup (once the app exists)
```bash
npm install
cp .env.example .env.local   # add your OpenAI key
npm run dev
```
Reference engine: `pip install -r scripts/requirements.txt && python3 scripts/reference_engine.py`
