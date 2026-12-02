# Progress log

Agents: update this at the end of every phase. Newest entry on top. Keep entries short: **Done · Next · Open issues**.

---

## UI restyle: calmer look (2026-12-02)
**Pre-restyle version**
- Git tag `v1-before-restyle` (commit `2877a19`), pushed to GitHub.
- Live pre-restyle deployment (permanent URL): https://crewfit-dh193w72e-aidan-o-driscoll.vercel.app. Until this restyle was deployed, https://crewfit-theta.vercel.app pointed at it.

**Done** (look only; no numbers or behavior changed)
- `styles/tokens.css`: one accent, a soft terracotta `#b5583c`, used only by the primary button (white text 4.7:1). Charcoal text `#2b3036`. One green (`--color-covered` solid for exact, `--color-covered-up` tint for one size up) and one muted amber `#c9953a` for outside the chart; the brown is gone. Red (`--color-error`) is for errors only. New tokens: `--color-soft` (chip / pill / secondary-button fill), `--color-track`, `--color-focus` (neutral focus ring), `--color-accent-hover`, `--color-covered-soft`.
- Headline number is charcoal. Step numbers, the spinner and focus rings no longer use the accent.
- Who's left out and error cards: white with a thin colored left border, no fill. **Next step now sits inside Who's left out** (green left border).
- Chips, the "includes one size up" pill, example buttons and the SKU stepper: soft fill, no outline. Crew-mix slider: one neutral track.
- Layout: input panel is sticky on desktop (scrolls inside itself if taller than the window). Headline, women and men bars and the order table share one card and fit the first screen at 1280×800. The summary paragraph is under a collapsed **Read the full summary**. Confidence and method stay collapsed below Who's left out. Section spacing 24 → 32 px.
- Amber and the green tint are fills and rules only; all text beside them is charcoal or the muted gray, so text contrast stays AA (lowest: white on the button 4.7:1, green number 5.0:1, muted text on soft fill 5.0:1).
- `docs/design.md` updated to match. Suite 89/89; lint and typecheck pass.
- Local check, all three example buttons: men's 19 of 35 (11 + 8), same order; women's 22 of 35, M 2, L 4, XL 8, 2XL 8; laid-flat → garment card. No console errors.
- **Deployed** to https://crewfit-theta.vercel.app (`npx vercel deploy --prod`, deployment `crewfit-6mfza3tpf`). Live check (real key): terracotta button, charcoal headline; the three examples are unchanged (men's 19 of 35, 11 + 8; women's M 2, L 4, XL 8, 2XL 8; laid-flat → garment card).
- Note: the pre-restyle deployment URL redirects to a Vercel sign-in when signed out (deployment protection on non-production URLs), so open it while logged in to Vercel.

**Next**
- Phase 5: demo readiness (real vendor copy-paste smoke test, `docs/demo-script.md`, backup recording). Unchanged by the restyle.

**Open issues**
- The sticky input panel scrolls inside itself when it's taller than the window, so on a short desktop window "Build my order" sits below the panel's own fold. Not yet tried on a laptop-height screen by a person.
- The crew-mix slider's neutral track is about 2.5:1 against white (under the 3:1 guideline for control parts); the thumb keeps a dark outline. Darken `--color-track` if that matters for the review.
- Only desktop (1280×800) was checked in the browser for the restyle; the stacked mobile layout wasn't re-checked.
- To go back: `git checkout v1-before-restyle`, or redeploy that tag with `npx vercel deploy --prod`.

---

## UI: balanced crew-mix slider (2026-12-02)
**Done**
- `components/crew-mix-slider.tsx` replaces the share-of-women slider + number box: one bar split by the thumb, men's share on the left, women's on the right, both readouts update while dragging. Built on the Base UI slider primitive (the shadcn wrapper doesn't pass thumb props). The slider's own position is men %; the form state and the API still get `pct_women = 100 − men`, so the engine contract is unchanged.
- Accessibility: thumb `aria-label` "Crew mix, men to women", `aria-valuetext` "40% men, 60% women"; visible end labels (hidden from screen readers to avoid reading the split twice); helper text names the arrow keys. Arrow / PageUp / PageDown / Home / End work.
- Local check: arrows (43% men, 57% women), mouse drag (82% / 18%), End and PageDown; the request sent `pct_women: 10` for "90% men, 10% women"; example buttons reset it to 40 / 60. Suite 89/89; lint and typecheck pass.
- **Deployed** to https://crewfit-theta.vercel.app. Live: slider reads "40% men, 60% women"; the three examples are unchanged (men's 19 of 35, 11 + 8, spec §9 order; women's M 2, L 4, XL 8, 2XL 8; laid-flat → garment card).

---

## Spec change: plausibility ceilings 70 → 90 in (2026-12-02, approved by Aidan)
**Decision**
- Chest, hip and waist upper bounds may go up to **90 in** (was 70); lower bounds and thigh (14–40) unchanged. 70 rejected real big-and-tall charts. Checked in `bridged_adults.csv`: 99th percentile waist 58.8, hip 60.7, chest 58.6 in; max waist 73.6, hip 73.7, chest 78.3 in.

**Done**
- `PLAUSIBLE_IN` updated in `scripts/reference_engine.py` and `lib/engine/constants.ts`; spec §4 table updated.
- New fixture 15: `data/charts/test_big_tall_synthetic.json` (2XL–7XL, waist up to 73, hip up to 77) + `15_big_tall_waist_73.json` (50 people, 20% women, 25–60, max 4 SKUs) → `ok` (would have been `implausible` before). Expected results regenerated with the reference; 01–14 unchanged byte-for-byte. 12 (chest 20–26) is still rejected.
- Tests: 15 fixtures; boundary tests (waist 73 accepted, an upper bound of 91 rejected as `implausible`). Suite 89/89 with the real key; lint and typecheck pass. Docs: data README, build plan, spec §9 count.
- **Deployed** to https://crewfit-theta.vercel.app. Live check (real key): a pasted big-and-tall chart (waist to 73, hip to 77) is accepted and gives an order; Try an example still gives 19 of 35 (11 exact + 8 one size up).

---

## Spec change: no-table text and empty orders (2026-12-02, approved by Aidan)
**Decisions**
- **Text with no size table reads as "couldn't read".** New first check in `validate_chart` (spec §4): nothing measured at all (no `dims`, nothing in `unrecognized`) → `no_table`, **repairable**, checked before the garment/unclear/no-supported-dims checks. The pipeline retries the parse once, then returns `unreadable`. Before, such text came back as `unclear_chart` or `no_supported_dims` ("This chart sizes by none found"); that "none found" fallback is now unreachable and was removed.
- **Empty orders always use the template** (spec §6, §7): no explain call when nothing is ordered; `explain` is `skipped` ("nothing ordered, so no explanation call").

**Done**
- `scripts/reference_engine.py` and `lib/engine/chart.ts` updated together. Ran the reference for the first time since Phase 1 (numpy 2.5.5 / pandas 3.1.2 in a scratch venv): before the change it reproduced all 13 committed expected files byte-for-byte; after it, they're still unchanged.
- New fixture 14 (`test_no_table_synthetic` chart + text, `14_redteam_no_table.json`) → `rejected` / `no_table` from the engine (structured input); spec §9 red team 3; data README and build plan say 14 fixtures.
- UI: removed the Phase 4 workaround that showed some rejects as "couldn't find a size table"; the pipeline now returns `unreadable` itself.
- Tests: engine 14 fixtures; read-chart (no table → one retry → unreadable, even with `measure: unclear`); pipeline (empty order → template, explain skipped, no model call); real key: the no-table text → `unreadable` with `no_table`. Suite 86/86 with the real key.
- Local browser check: shop text and the no-table text → "Couldn't find a size table"; one-size 6XL chart → "fits almost no one" with the template summary and the skip shown in the trace.

- **Deployed** to https://crewfit-theta.vercel.app. Live check (real key): the three example buttons give the same results as before (men's 19 of 35, 11 + 8, spec §9 order; women's M 2, L 4, XL 8, 2XL 8; laid-flat → garment card). The no-table text → "Couldn't find a size table" with the `no_table` message; the 6XL-only chart → "fits almost no one", template summary, explain skipped in the trace.

**Next**
- Phase 5: demo readiness.

---

## Phase 4 · UI (2026-12-02)
**Done**
- Full single page per `docs/design.md`: inputs left (~40%), results right (~60%), stacked below `lg`. `components/crewfit-app.tsx` holds the state; `crew-form`, `chart-input`, `example-buttons`, `empty-state`, `pipeline-steps` (running list + `stages[]` trace), `result-view`, `coverage-bars`, `order-table`, `left-out-panel`, `confidence-card`, `validation-card`, `work-trace` (trace + parsed chart table), `status-cards` (rejected / unreadable / error / invalid input), `disclosure`. shadcn input, textarea, label, slider, badge, collapsible, card added; colors only via tokens (slider thumb `bg-white` → `bg-card`).
- Headline uses the engine's `facts` (same rounding as the explanation): "fits about 19 of 35 people (55%) · 11 exact and 8 one size up (plan a try-on)", always visible; women vs men bars drawn from the engine's exact / covered / outside-chart percentages (no numbers derived in the UI). "Not checked: …" under the headline. Left out: not-ordered count + add-next chips showing **both** exact and newly covered; outside-chart reasons with women/men bars and counts written out (reasons at 0.0 hidden). Next step callout. Confidence + model validation card (from `data/model_metrics.json`). Empty-state sample is rendered from the committed demo result (fixture 01), not typed in.
- Inline crew validation (`lib/ui/format.ts` `checkCrew`, same rules as `validateCrew`); button disabled until valid; 20k-char chart cap mirrored. Example buttons fill the demo crew + chart and run at once. Network/API error card with retry, inputs kept.
- `lib/llm/fill.ts`: fill-and-check, template and next step moved out of `explain.ts` (re-exported there) so the browser can show the next step without the OpenAI client. New `nextStepText(facts)`.
- **API addition (architecture contract):** ok responses carry `order_one_size_up` (expected people per ordered SKU who wear it one size up), from `lib/engine/order-lines.ts`. It only re-reads the order step's assignment; the reference result is unchanged. Drives the "includes one size up" tag (shown at ≥ 0.5 people).
- `?template=1` on the page sends `force_explain_failure`, so the "summary fell back" state can be shown from the UI.
- Tests: `tests/ui.test.ts` (crew check messages, formatting, demo next step, per-line one-size-up sums to the engine's total). Suite 82/82 with the real key; lint, typecheck, `next build` pass.
- Local browser check (dev server, real key), every state in the design table: empty; invalid input (headcount 3 → message, button disabled); running; men's example (spec §9 order, 19 of 35, 11 + 8); women's example (M 2, L 4, XL 8, 2XL 8; uses predicted chest); laid-flat → garment card with what was detected; implausible chest; glove → hand circumference; no-table text → "couldn't find a size table"; one-size 6XL chart → "fits almost no one"; inseam chart → "Not checked: inseam"; `?template=1` → template note in the trace; fetch failure → error card, inputs kept. Narrow (375 px): stacked, no horizontal scroll, scrolls to results on run.

- **Deployed** to https://crewfit-theta.vercel.app (`npx vercel deploy --prod`).
- **Done-check on the deployed URL (2026-12-02, real key): passes.** Desktop and 375 px: Try an example → L·Short 6, L·Regular 3, XL·Short 3, 2XL·Regular 4, 3XL·Short 3 (19 units), 19 of 35 (55%), 11 exact + 8 one size up, uses measured dimensions only, next step "length below 5'3"" (~12 s). Women's chart → M 2, L 4, XL 8, 2XL 8 (22 units), 22 of 35 (64%), all exact, uses predicted chest (~13 s). Laid-flat → garment card, no order (~4 s). No horizontal scroll on narrow. The other design-table states were triggered locally (see above).

**Next**
- Phase 5: demo readiness (real vendor copy-paste smoke test, `docs/demo-script.md`, backup recording).

**Open issues** (both resolved by the spec change above)
- ~~Text with no size table comes back as a reject (`unclear_chart` or `no_supported_dims`, "This chart sizes by none found") because spec §4 checks the measure and dims before sizes. The UI shows these as "Couldn't find a size table" when nothing at all was read (no sizes, dims or unrecognized). Changing the validation order or that message would be a spec + reference change: ask Aidan.~~
- ~~The LLM explanation for a no-order result reads awkwardly~~: empty orders now always use the template.

---

## Phase 3 · Pipeline + API + first deploy (2026-12-02)
**Done**
- `lib/pipeline.ts`: parse → normalize → validate (→ repair once | reject) → simulate → size → order → summarize → explain → fill_and_check. Crew is validated before any model call. Each stage that ran goes in `stages[]` (name, status, detail, ms). A parse-time API failure returns `{status: "error", message}` (HTTP 502) with no internals.
- Engine: `summarize` now calls `buildSummary(crew, chart, warnings, people, sized, choice)` so the pipeline can time simulate / size / order separately. No behavior change (13 fixtures still pass).
- `lib/llm/explain.ts`: placeholder-only prompt (facts names + values as input), strict JSON `{text}`, 10 s budget (abort + race). `fillAndCheck` rejects any digit outside a placeholder (any script), unknown placeholders, stray braces, empty or very long drafts. `templateDraft` builds the fallback from the same placeholders and goes through the same check; its next step follows the top outside-chart reason (shorter → ask for a length below `{shortest_length_starts}`).
- `app/api/plan/route.ts`: POST per the architecture contract, one JSON response, `maxDuration = 60`. Copies only the five crew fields; chart text capped at 20k chars. Optional `options.force_explain_failure: true` skips the explain call (added for the Phase 3 done-check; not in the architecture contract, harmless: it only forces the template).
- `lib/engine/population.ts`: the default CSV path is written literally so Turbopack traces only `data/bridged_adults.csv` (it was tracing the whole project). `next.config.ts` also lists the CSV in `outputFileTracingIncludes` for `/api/plan`. Checked in `.next/.../route.js.nft.json`.
- Bare page: server component reads the men's coverall text; "Try an example" → headline with exact + one-size-up split, women vs men, order table, explanation and its source.
- Tests: `explain.test.ts` (fill-and-check rules, template text for the demo, template passes its check on every fixture, timeout aborts), `pipeline.test.ts` (fake models: full stage trace, template on bad draft / error / timeout / forced, garment stops before the engine, crew checked first, API error). Suite 76/76 with the real key.
- Local check with the real key (dev server): example button returns the spec §9 order with an LLM explanation; curl with the garment text → `garment_chart`; forced failure → same order + template text.

- **Deployed:** https://crewfit-theta.vercel.app (Vercel project `crewfit`, deployed with `npx vercel deploy --prod` from this folder). `OPENAI_API_KEY` and `OPENAI_MODEL` set for Production and Preview.
- **Done-check on the deployed URL (2026-12-02, real key): all three pass.** Example → L·Short 6, L·Regular 3, XL·Short 3, 2XL·Regular 4, 3XL·Short 3 (19 units), 19.3 covered = 11.4 exact + 8.0 one size up, LLM explanation passed fill-and-check (parse ~11 s, explain ~4 s, engine < 1 s; the deployed route reads `bridged_adults.csv`). Garment text → `rejected` / `garment_chart`. `force_explain_failure` → same order with the template text.

**Next**
- Phase 4: the full UI per `docs/design.md`.

**Open issues**
- ~~Headline shows engine decimals as JS prints them~~ (fixed in Phase 4: headline uses facts; detail counts use one decimal).
- `vercel link` couldn't connect the GitHub repo (the Vercel GitHub app likely isn't installed for it), so pushes don't auto-deploy. Deploy with `npx vercel deploy --prod`, or install the app and run `vercel git connect`.
- `vercel link` added `VERCEL_OIDC_TOKEN` to `.env.local` and `.env*` to `.gitignore`; the `.gitignore` change was reverted (it would hide `.env.example`; `.env.local` is already ignored).

---

## Phase 2 · Chart parsing (2026-12-02)
**Done**
- `lib/llm/client.ts`: server-only OpenAI client (Responses API, strict JSON schema). Key and model from `OPENAI_API_KEY` / `OPENAI_MODEL`; a refusal throws.
- `lib/llm/chart-schema.ts`: the parser's wire format. Strict schemas can't have free-form keys, so each supported dim is a nullable field (`{lo, hi}` per size) and length options are a list; `wireToChart` reshapes that into the spec §3 chart (no unit changes). Unsupported measurements can only go in `unrecognized`. `checkWireShape` is the spec's "JSON doesn't match the schema" check (repairable).
- `lib/llm/parse-chart.ts`: prompt with the spec §3 rules; the pasted text is fenced and treated as data (prompt injection). Repair input carries the problems and the previous transcription.
- `lib/llm/read-chart.ts`: parse → normalize → validate → one repair retry. Reject-kind problems stop at once (even alongside repairable ones); a second failure is `unreadable`. Empty text is `unreadable` without an API call. Records `steps` (stage, status, detail, ms) for Phase 3's `stages[]`.
- `tests/read-chart.test.ts` (offline, fake model): wire conversion, strict schema, shape check, cm normalization, retry fed with problems, no third call, invalid JSON retry, garment / no-dims / implausible rejections without retry, empty text, API error.
- `tests/parse.test.ts` (real key): the Phase 2 done-check. Men's, women's, women's cm and partial-inseam texts → reference JSON (±0.01, `unrecognized` compared case- and underscore-insensitively); garment → `garment_chart`; glove → `no_supported_dims` with hand circumference; women's text, cm text and structured chart → same engine result. Loads `.env.local` via `@next/env`; skipped without a key.

- **Real-key run (2026-12-02, model `gpt-6.2-sol`): all 7 parse tests passed, twice in a row (~48 s per run).** Full suite 56/56. Done-check met.
- Fix: Next's `loadEnvConfig` skips `.env.local` when `NODE_ENV=test`, so the tests were silently skipping; `parse.test.ts` now uses `process.loadEnvFile`.

**Next**
- Phase 3: pipeline + `/api/plan` + thin page + first Vercel deploy.

**Open issues**
- The real-key tests make ~9 API calls per `npm test` (~48 s). If that gets slow or costly, split them into a separate script (e.g. `npm run test:llm`).

---

## Phase 1 · Engine (2026-12-02)
**Done**
- `lib/engine/` ports `scripts/reference_engine.py`: `crew.ts` (input validation), `chart.ts` (normalize + validate, spec §4), `population.ts` (CSV load + cache), `simulate.ts`, `size.ts`, `order.ts` (half credit, exhaustive ≤ 200k else greedy, same ties), `quantities.ts` (largest remainder), `facts.ts`, `run.ts` (`runEngine`, plus `summarize` for an already validated chart), `index.ts`.
- `numeric.ts` reproduces the float behavior that could flip ties or rounding: Python's `round()` (exact value, ties to even), numpy's pairwise `sum()` (first element seeds it), pandas' Kahan group sums, code-point string sorting, `:g` and list-repr formatting for messages.
- `tests/engine.test.ts`: all 13 fixtures pass, plus 11 (cm) = 03. Checked separately: every TS result is identical to its expected JSON (no number off even by 0.1). All 13 run in under 1 s total.
- `tests/numeric.test.ts`: Python-rounding cases, numpy sum, largest-remainder ties, feet/inches.

**Next**
- Phase 2: chart parsing (`lib/llm/parse-chart.ts`), one repair retry. Needs `OPENAI_API_KEY` and `OPENAI_MODEL` in `.env.local` for the real-key test.

**Open issues**
- numpy/pandas aren't installed on this machine, so `python3 scripts/reference_engine.py` wasn't re-run; tests compare against the committed expected files.
- JSON objects reorder integer-like keys, so a length option literally named e.g. "30" would lose its order in `lengths_height_in`. Not a concern for real charts (Short/Regular/Tall); revisit if a parser ever emits numeric length names.
- Crew validation: a value like `35.0` counts as whole in JS but not in Python. Same behavior for every real input.

---

## Phase 0 · Project setup (2026-12-02)
**Done**
- Git initialized on `main`; docs/data committed first (`3ecba73`), then the scaffold.
- Next.js 16.4 (App Router, TypeScript, Tailwind v4, ESLint, no `src/`) scaffolded in a temp folder and moved to the repo root. Kept this repo's `README.md` and `.gitignore` (added Next's extra entries; `.env.example` stays tracked). Next 16 writes a block into `AGENTS.md` on every `next dev`; it's committed so the tree stays clean.
- shadcn/ui (`base-nova` style, Base UI primitives, lucide icons). Its default palettes are removed; `app/globals.css` maps every shadcn variable onto `styles/tokens.css`, plus `bg-status-covered`, `-covered-up`, `-warning`, `-error` utilities. Light theme only.
- `styles/tokens.css`: all tokens named in `docs/design.md` (colors, Inter via `next/font`, 10 px radius, spacing scale).
- Placeholder page (`app/page.tsx`) shows the header, status swatches and a disabled "Build my order" button. Checked in the browser: all tokens resolve.
- Scripts: `typecheck` = `next typegen && tsc --noEmit` (typegen is needed for Next's global `LayoutProps` type); `test` = `vitest run` with `tests/setup.test.ts` (alias smoke test).
- `@types/node` bumped to ^24 to match Node 24 and Vitest 5's peer range.
- `.claude/launch.json` starts the dev server for the Claude desktop preview.
- Pushed to the public GitHub repo https://github.com/Aidan-OD-tech/crewfit (`origin`, branch `main`). `gh` lives at `~/.local/bin/gh` (not on PATH by default).
- Lint, typecheck, test and `next build` all pass.

**Next**
- Phase 1: engine in `lib/engine/` + `tests/engine.test.ts` against the 13 fixtures.

**Open issues**
- `shadcn` is a runtime dependency because `globals.css` imports `shadcn/tailwind.css`.

---

## Doc review fixes (2026-12-02, before Phase 0)
External review (ChatGPT) of the docs; every finding was checked against the reference engine and confirmed. Spec changes approved by Aidan.

**Decisions**
- **"Covered" = exact size or one size up, but one size up earns half credit** (`UP_CREDIT = 0.5`). The old rule counted them equally, so the demo order skipped M and XL (L and 2XL only) and 9.9 of 19.9 "covered" people got one size up. Compared on the demo crew: old rule 19.9 covered / 10.1 exact; exact-only 15.1 / 13.6; half credit **19.3 / 11.4**. Half credit keeps coverage while exact fits win close calls. The headline must always show the exact vs one-size-up split; the second layer shows who's left out.
- **Demo charts:** keep the Carhartt men's coverall as the main live case (strong "shorter than 5'3"" story, but it uses measured dims only). Add the women's coverall as a one-click second example so the ML model's predicted chest visibly drives a result. Mixing men's and women's charts in one order, and a unisex Tyvek chart, went to the backlog.

**Done**
- `reference_engine.py`: crew-input validation (whole numbers, headcount 5–500); `normalize_chart` (cm→in, kg→lb, rounded to 0.01) and `validate_chart` (spec §4, repairable vs reject); waist plausibility floor lowered to 22 in (the women's XS waist is 27, which the old 28-in rule rejected); unsupported measurements read from `unrecognized` → `not_checked`; half-credit order objective with explicit ties; zero-unit lines dropped and `units_ordered` added; order listed in size order; exact vs one-size-up counts and %; outside-chart by reason × sex; `measured_dims_only` and `order_method` in confidence; `facts` for placeholder-based explanations.
- Fixtures: glove chart now lists hand circumference in `unrecognized`; new charts (women's in cm, implausible body, partial with inseam) and texts; new crew cases 07–13. All 13 expected results regenerated; 11 (cm) matches 03 exactly.
- Docs: spec §2–9 (parse → normalize → validate → engine contract, retry ownership, half credit, quantities, facts, placeholder explanation with template fallback, new demo numbers); build plan (git + GitHub in Phase 0, deploy a thin slice in Phase 3, no streaming, real-key parse check, three example buttons); design (split always visible, reason × sex bars, new states); architecture (`stages[]` in one response, file layout); CLAUDE.md (rules 2, 3, 6; test timing); backlog; data README.

**Next**
- Phase 0. The repo isn't under git yet: create the GitHub repo and commit the docs/data first.

**Open issues**
- Demo order still has one gap in Short (L, XL, 3XL; 2XL·Short wearers go one size up to 3XL). Acceptable under half credit; revisit with user testing.
- The top add-next suggestion for the demo (M · Short) adds 2.7 exact fits but only 0.3 newly covered people; the UI must show both numbers.
- Rounding-tie and greedy-vs-exhaustive tie cases have no dedicated synthetic fixture yet.
- Carhartt charts came from `reworked.carhartt.com`; verify against Carhartt's main product pages (and check whether the men's chart lists chest) before quoting numbers.
- The `.txt` chart fixtures were reconstructed from the published tables; replace them with exact copy-pastes from the vendor pages when convenient.
- Notebooks still say "SizeBridge" (the project's earlier name).
- Instructor note: the project uses ANSUR II + NHANES rather than the midterm's dataset.

---

## Repo created (before Phase 0)
**Done**
- Docs: `CLAUDE.md`, `AGENTS.md`, `docs/` (brief, spec, architecture, design, build plan, backlog).
- Data: civilian bridged table, model metrics, held-out residuals, two coverall charts (structured JSON + pasted-text versions), synthetic red-team charts.
- `scripts/reference_engine.py` + 6 crew fixtures with expected results.
- Notebooks 01 (data bridge) and 02 (coverall charts) copied from the SizeBridge working folder.

**Next**
- External review of these docs, then Phase 0.
