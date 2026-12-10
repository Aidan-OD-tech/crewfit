# Build plan

One phase at a time. Each phase ends with its **done-check**, then lint + typecheck + tests, an update to `docs/progress.md`, and a commit pushed to GitHub.

**Demo target = Phases 0–5.** Phases 6–8 are for the final submission. The order is built so a thin version is **deployed early** (Phase 3) and then filled in.

---

## Phase 0 · Project setup
- Make sure the repo is under git and pushed to GitHub (create the repo if it isn't there yet). Commit the existing docs and data first, before scaffolding.
- Create the Next.js app **in this repo root** (keep `docs/`, `data/`, `scripts/`, `notebooks/` and the root `.md` files): TypeScript, App Router, Tailwind, ESLint, no `src/` folder.
  `create-next-app` refuses to run in a folder that already has files, so scaffold into a temporary folder and move its contents up, then delete the temp folder:
  `npx create-next-app@latest crewfit-tmp --ts --tailwind --eslint --app --use-npm --no-src-dir`
  Merge carefully: keep this repo's `README.md` and `.gitignore` (add any Next.js entries to it).
- Add shadcn/ui (`npx shadcn@latest init`), a test runner (Vitest), and scripts `typecheck` (`tsc --noEmit`) and `test` (Vitest; a trivial passing test is fine for now).
- Add `styles/tokens.css` with the tokens named in `docs/design.md`, wired into Tailwind/shadcn theme variables.
- Confirm `.gitignore` covers `.env.local`, `node_modules`, `.next`.

**Done-check:** `npm run dev` shows a placeholder page using the tokens; `npm run lint`, `npm run typecheck`, `npm test` all pass.

## Phase 1 · Engine (no UI, no LLM)
- Implement `lib/engine/` to match `docs/spec.md` §4–5 and `scripts/reference_engine.py` exactly: crew-input validation, normalize + validate chart, load + cache population, simulate, size, choose order (half credit for one size up; exhaustive ≤ 200k combos, else greedy; same tie rules), quantities (largest remainder, drop zero lines, size order), left-out layer (incl. reason × sex), confidence, facts.
- Input is an already-structured chart JSON (`data/charts/*.json`).
- `tests/engine.test.ts`: for every `data/fixtures/crews/*.json`, load its `chart_file`, run the engine, compare to `expected/`. Exact match for SKUs, order, statuses, reason codes, facts; numbers within ±0.1.
- Match float behavior: compare scores rounded to 12 decimals, round normalized chart values to 0.01, stable sort for rounding ties.

**Done-check:** all 15 fixture tests pass, including the rejections, the greedy case (09), the dropped-zero-lines case (08) and the cm case (11, identical to 03).

## Phase 2 · Chart parsing (LLM)
- `lib/llm/parse-chart.ts`: OpenAI call with a JSON schema (structured output) and the parsing rules from spec §3. Returns the raw parsed chart; normalization and validation are the engine's (Phase 1).
- Repair: one retry, fed with the **repairable** problems from validation. Reject-kind problems never retry.
- Tests (need the API key): parse each `data/fixtures/charts/*.txt` and compare to the matching `data/charts/*.json` after normalization (sizes, dims, ranges ±0.01, `unrecognized`). **Run these with the real key at least once and record the result in progress.md; a skipped test doesn't count.**
- End-to-end check: the women's **text**, the women's **cm text** and the structured women's chart all reach the same engine result.

**Done-check:** both Carhartt texts and the cm text parse to the reference JSON; the garment text is `garment`; the glove text has no supported dims and lists hand circumference in `unrecognized`; the inseam text puts `inseam` in `dims`; the sleeve text lists `sleeve` in `unrecognized`.

## Phase 3 · Pipeline + API + first deploy (thin slice)
- `lib/pipeline.ts` runs: parse → normalize → validate (→ repair once) → engine → explain → fill_and_check (spec §6–7). Records each stage's name, status, short detail and output in `stages[]`.
- `lib/llm/explain.ts`: placeholder prompt, fill-and-check, ~10 s timeout, template fallback.
- `app/api/plan/route.ts` per `docs/architecture.md`. **No streaming:** one response with `stages[]`.
- A bare page: "Try an example" button → order table + headline. No styling beyond tokens.
- **Deploy to Vercel now** (env vars set). Confirm the deployed route can read `data/bridged_adults.csv`.

**Done-check:** on the **deployed URL**, with the real key: the example returns the expected order (spec §9); `curl` with the garment text returns the `garment_chart` rejection; forcing the explain step to fail still returns the order with the template text.

## Phase 4 · UI
- Build the page per `docs/design.md`: inputs, one honest loading state, results (headline with exact + one-size-up split, order table, who's left out with reason × sex bars, next step, confidence, how-it-was-worked-out from `stages[]`), all states.
- Example buttons: **Try an example** (men's coverall + demo crew), **Try the women's chart** (same crew), **Try a laid-flat chart** (garment red team).
- Use shadcn components themed only via tokens.

**Done-check:** in the deployed app, the three example buttons work end to end and look right on desktop and a narrow window. Every state in the design table can be triggered.

## Phase 5 · Demo readiness
- Smoke-test the live URL with all three example buttons and one **real copy-paste** from a vendor page (not a fixture).
- Write `docs/demo-script.md`: the 2-minute click path, exact inputs, what to say at each result (say the exact vs one-size-up split out loud), the women's-chart moment where predicted chest matters, and the closing line.
- Record a backup screen recording.
- Optional, if time: a "How it works" section with the system diagram (the slides have it anyway).

**Done-check:** live URL works for all demo cases; recording saved.

---

## Phase 6 · Benchmark (final)
- `benchmark/cases.json`: ≥ 20 cases. Mix: ordinary charts (several real vendors, in/cm), difficult (fractions, two rows per size, merged sizes, extra columns, mixed body + garment columns), failure/edge (garment charts, gloves, empty/garbled text, prompt injection inside the chart text, impossible numbers, under-18 crews).
- Measure: parse accuracy (exact ranges), correct accept/reject, explanation fill-and-check pass rate (and how often the template is used), end-to-end task success, latency.
- **Baseline:** one plain LLM prompt (no data, no engine) asked for the same order. Score the same way.
- Script to run all cases and write raw results + summary + one chart. Document the scoring rules.

## Phase 7 · UX revisions
- Test with 2–3 people (e.g. lab managers). Record two consequential changes and why (needed for the brief). The exact vs one-size-up headline (decided 2026-12-02 after review) is a candidate.

## Phase 8 · Portfolio + submission
- Portfolio page content: app link + example, walkthrough video, product story, data and ML (link notebooks), benchmark results, system diagram, limitations.
- README setup instructions; check all links and permissions.
