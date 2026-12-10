# CrewFit: instructions for coding agents

Read this file first, then `docs/progress.md` to see where the work stands. Codex reads `AGENTS.md`, which points here.

## What CrewFit is (one paragraph)

A web app for people who buy PPE and workwear for a crew (safety managers, lab managers). The buyer describes the crew, pastes a vendor's **body-size chart**, and sets the most SKUs (size × length) they're willing to order. CrewFit returns (1) a suggested order that covers as much of the crew as possible within that limit, saying how many get their exact size and how many get one size up, and (2) who would still be left out, why, and which extra SKU would help most. It uses U.S. civilian body data (NHANES 2021–23) plus a regression bridge trained on U.S. Army data (ANSUR II) for measurements NHANES lacks. Class: DESIGNTK 530 final project (Duke).

## Read before building

| File | What it holds |
|---|---|
| `docs/brief.md` | What the course requires: demo now, final later |
| `docs/spec.md` | **The product spec.** Inputs, outputs, engine rules, LLM and agent behavior, guardrails |
| `docs/architecture.md` | System diagram, data flow, file layout, API contract |
| `docs/design.md` | Screens, interactions, states, visual direction |
| `docs/build-plan.md` | Phases, in order, each with a done-check |
| `docs/progress.md` | Running log. **Update it at the end of every phase** |
| `docs/backlog.md` | Ideas deliberately out of scope. Don't build these unless asked |
| `data/README.md` | Every data file: source, columns, units |

## Stack

- Next.js (App Router) + TypeScript, Tailwind CSS, shadcn/ui components
- OpenAI Node SDK, called **only from server code** (route handlers / server actions)
- No database. Data files in `data/` are read on the server
- Python only for `scripts/` and `notebooks/` (offline). The app must not need Python at runtime
- Git + GitHub; deploy on Vercel from Phase 3

## Commands

```bash
npm install
npm run dev          # http://localhost:3000
npm run lint
npm run typecheck    # add in Phase 0: tsc --noEmit
npm test             # add in Phase 0 (Vitest); engine fixture tests arrive in Phase 1
python3 scripts/reference_engine.py   # regenerate expected fixtures (numpy, pandas)
```

## Hard rules

1. **Secrets:** `OPENAI_API_KEY` lives in `.env.local` only. Never commit it, log it, or send it to the browser. Model name comes from `OPENAI_MODEL`.
2. **Numbers come from code, never from the LLM.** The LLM parses charts into JSON and writes explanations **with named placeholders** (`{covered_people}`); code fills in the values from the engine's `facts` and rejects any draft that contains a digit of its own. Every percentage, count and quantity shown is computed by the engine.
3. **One contract: parse → normalize → validate → engine.** The parser only transcribes. Unit conversion and every check happen in code (spec §4). Repairable problems get one parse retry; reject-kind problems stop immediately.
4. **Build it generic.** Any body-size chart that uses supported measurements must work. The Carhartt charts are **test fixtures**, not hard-coded answers. Never special-case a vendor name.
5. **The TypeScript engine must match `scripts/reference_engine.py`.** If they disagree, the Python reference wins unless the spec is changed on purpose (update both, regenerate fixtures, and log it in progress.md).
6. **Be honest about fit.** Always show how many people get their exact size vs one size up, next to the headline. Never hide the split.
7. **Fail honestly.** Garment (laid-flat) charts, implausible values, unsupported measurements and unreadable charts produce a clear message and no order. Never guess a size table.
8. **Don't use race or ethnicity** anywhere: not as input, not as a breakdown.
9. **Keep scope.** Don't add prices, budgets, rosters, image upload, accounts, gear types beyond coveralls and hi-vis vests, or more than two charts per order. See `docs/backlog.md`.

## How to work

- Work **one phase at a time** from `docs/build-plan.md`. Finish its done-check before starting the next.
- After each phase: run lint, typecheck and tests. Fix failures, update `docs/progress.md` (done / next / open issues), then commit with a clear message and push to GitHub.
- Prefer small, readable files. Engine logic lives in `lib/engine/` with no React or network code, so it can be unit-tested.
- Before changing anything in `docs/spec.md`, ask the user. Phase details in the build plan can be adjusted if you log why.
- If something in the docs conflicts, stop and ask rather than picking one.
