# Progress log

Agents: update this at the end of every phase. Newest entry on top. Keep entries short: **Done · Next · Open issues**.

---

## Cleanup before submission (2026-12-10)
**Done** (approved by Aidan)
- Removed stale planning files: `docs/brief.md` (the course brief now lives on Canvas), `docs/design.md` (described the pre-UX-pass layout; the current look is in `styles/tokens.css`, `components/` and the UX entries below), `docs/build-plan.md` (all build phases finished) and `.claude/launch.json` (local preview config). Older entries below still mention them as history.
- Updated every live reference (README, CLAUDE.md, code comments). Merged feature branches deleted on GitHub; tags `v1-demo-day` and `v1-before-restyle` kept.

---

## Packaging for submission (2026-12-10)
**Done**
- README rewritten for the submission: live URL first, what it does (vests, two-chart orders, editable order), how it works with the diagram, benchmark summary and how to run it, data sources and documentation, and local setup (your own OpenAI key + `OPENAI_MODEL`).
- `docs/architecture.md`: diagram and API contract updated for inseam, vests, two charts (`chart_texts`, `charts`) and `/api/rescore`. Image for the portfolio: `docs/system-diagram.svg` / `.png`.
- Chart names cleaned for display (`lib/chart-name.ts`, applied in the pipeline): "MEN'S COVERALLS SIZE GUIDE" → "Men's Coveralls". Drops size guide / size chart wording and title-cases shouted words; keeps the cut, so mixed-order labels and every number are unchanged. Tests: `tests/chart-name.test.ts`, plus the mixed-order pipeline test checks the names.
- Notebooks 01 and 02 re-run with outputs (outside the repo, per Aidan): the prepared data files reproduce byte for byte. Filled copies (.ipynb + PDF) are in the project files under `final/notebooks/`, not committed.
- Independent check with a real key: lint, typecheck, 130/130 tests. Live: 19/35 (11 + 8), vest 30/35 (27 + 3), mixed 20/35 (15 + 5) with "Men's Coveralls + Women's Coveralls" in the result and copy text; editing the mixed order still works (add → 23, reset → 20). README facts checked against the repo (`.env.example`, `scripts/requirements.txt`, model metrics, 4,232 adults, benchmark figures; the offline benchmark command runs). Diagram matches the code (10 s explain timeout, half credit for one size up, `/api/rescore`). The notebook re-run was not repeated in this check.

**Open issues**
- The live site needs a deploy after merge for the cleaned names.

---

## Polish: spec-sheet styling (2026-12-10)
**Why**
- A final styling pass on the workwear look, after the editable order landed.

**Done**
- Styling only (components and `styles/tokens.css`; no engine, pipeline, API or test changes): reflective-tape header band, one focus style (navy edge + hi-vis ring), short mechanical motion that turns off under reduced motion, no decorative shadows.
- Independent check with a real key: lint, typecheck, 125/125 tests. Live: 19/35 (11 + 8), vest 30/35 (27 + 3), mixed 20/35 (15 + 5); editing still works (add M · Short → 20, reset → 19). No sideways scroll at 1280 px or 375 px; all 43 focusable controls show a focus style; contrast spot check found no text under 4.5:1.

---

## Editable order (2026-12-10)
**Why**
- Aidan's request: let the buyer treat the recommendation as a starting point (add a suggested size, change or remove lines, reset).

**Done**
- Each order line has −/+ (spare units only; doesn't change who is covered) and × (remove; disabled on the last line). The "If you added…" suggestions have Add buttons. "Reset to recommended" restores CrewFit's pick exactly; an edited order is tagged and shows the recommended numbers beside it, with a note when it stocks more SKUs than the limit. The written summary is labelled as describing the recommended order.
- Adding or removing a size calls `/api/rescore` (engine only, no LLM): `chooseOrder` takes an optional fixed SKU list instead of searching; `lib/rescore.ts` re-validates the charts sent back from the browser. The default search path is unchanged, so the Python reference and fixtures are unaffected (the reference has no fixed-SKU mode). Copy text follows the edited lines.
- Independent check with a real key: 125/125 tests. Recommended numbers unchanged (19, 30, 20 of 35). Men's coverall: add M · Short → 20, then remove XL · Short → 17, then reset → 19 with the original lines. Mixed order: add Men's 3XL · Short → 23, remove Women's 2XL → 20, reset exact. No sideways scroll at 375 px.

**Open issues**
- The "left out" breakdown and next step follow the edited order, but the LLM summary stays on the recommended one (labelled as such).

---

## UX pass: single column, copyable order, workwear look (2026-12-10)
**Why**
- Aidan's feedback after demo day: the result was dense, scrolled sideways, didn't say what to do next, and looked generic.

**Done**
- Header: a general what/why pitch (no persona) and three steps (describe crew, paste chart, copy the order).
- One column top to bottom: form, result, details. No side-by-side panes; no page-level horizontal scroll at 1024 px or 375 px.
- Result shows the headline, "What to order" with **Copy order** (plain text for an email) and **Copy for a spreadsheet** (tab-separated, product per chart in mixed orders), then who's left out. Women vs men bars, the written summary, confidence and every step sit behind "How this was worked out". `lib/ui/order-text.ts` only reformats the engine's order lines; 3 new tests.
- Footer names the data (CDC NHANES 2021–23, U.S. Army ANSUR II) with links.
- Restyle (signed off by Aidan): workwear palette (navy on concrete grey, hi-vis yellow for the header band and primary action, safety orange for left out).
- Independent check with a real key, after merging with the benchmark and chart-name fix: lint, typecheck, 118/118 tests; live men's coverall 19/35 (11 + 8), vest 30/35 (27 + 3), men's + women's 20/35 (15 + 5); copy text matches the order; both data links load.

**Open issues**
- If the browser blocks the clipboard, the copy buttons give no feedback (the text is still selectable under "See it as text").
- Mixed-order product names show the chart's raw title line (e.g. "MEN'S COVERALLS SIZE GUIDE") in the header and copy text.

---

## Fix: mixed-order chart label when the parser says "Pasted chart" (2026-12-10)
**Why**
- Live check: the parser sometimes named the women's chart "Pasted chart", so it was labelled "Chart 2", the women-only rule didn't apply, and men were put in women's sizes (27/35, SKUs like "Chart 2 L").

**Done**
- `nameWithCut` (`lib/engine/run.ts`): in a mixed order, when the parsed name doesn't say the cut, the pipeline scans the first 5 lines of that chart's pasted text for women's / men's / unisex and puts that line in the name, so the label (and the women-only rule) no longer depend on the parser alone. Engine and reference unchanged.
- Parse prompt: a title line ("WOMEN'S COVERALLS SIZE GUIDE") becomes the name, keeping Women's / Men's / Unisex; "Pasted chart" only when there's no title.
- Tests: pipeline with a fake parser that names both charts "Pasted chart" gives fixture 19's order with labels Men's / Women's; `nameWithCut` unit cases. Suite 106 passed, 9 skipped without a key.
- Independent check with a real key: 115/115 tests; men's + women's run live 4 times, 20/35 (15 + 5) every time with Men's / Women's labels; men's coverall 19/35 and vest 30/35 unchanged. Names now come out as the chart's title line (e.g. "MEN'S COVERALLS SIZE GUIDE").

---

## Benchmark (2026-12-10)
**Why**
- Final requirement §5: 20+ cases, scoring, a baseline, results, failures and next steps.

**Done**
- `benchmark/`: 27 cases (7 ordinary, 13 difficult, 7 edge/red team), rule-based scoring in `lib/score.ts` (no LLM judge), a one-prompt baseline on the same model, an offline oracle check, and `npm run benchmark` (tsx pinned as a devDependency). Results in `benchmark/results/` (raw, scored, summary, chart); `combined/` merges both real-model runs. README has the design, findings, failures and next steps.
- Real model, 27 cases × 3 repeats: CrewFit 100% task success (81/81), baseline 37% (30/81). Both refuse correctly; the baseline's coverage claims are honest in only 24% of orders (mean error 5.1 people vs 0.08).
- Independent check: `--rescore` reproduces the combined results byte for byte (apart from a timestamp); the offline oracle runs without a key; README figures match `scored.jsonl`.

**Next**
- A held-out set of real vendor charts; re-score orders on measured ANSUR II people; fix the small-crew headline (needs a spec change).

**Open issues**
- CrewFit's 100% is partly by construction (the reference is its own engine on the truth chart); the README says so.
- Crews of 5: the headline counts people in SKUs whose quantity rounds to zero (b09, b16), a small overstatement within tolerance.

---

## Summary fixes after the local check (2026-12-10)
**Why**
- Aidan's local run (real key, 113/113 tests) found two summary glitches: the vest summary rounded to 27 exact + 4 one size up against 30 covered, and the inseam summary said "1 get the next size up".

**Done**
- Facts (Python + TS): `one_size_up_people` = rounded covered − rounded exact, so the parts always add up to the headline (changes 4 fixtures by one person; e.g. vest 27 + 3 = 30). New facts `covered_people_phrase`, `exact_people_phrase`, `one_size_up_people_phrase` ("1 person" / "3 people"); the explain prompt says to use them, or count-neutral wording, when grammar depends on a count. All expected fixtures regenerated; suite 104 passed, 9 skipped without a key.
- Merged `feat/mixed-charts` (vest, inseam, mixed charts) into `main`.

---

## Mixed orders: men's + women's charts (2026-12-10)
**Why**
- Promised in the demo day Q&A for the final ("size everyone on both and choose from both lists"). Spec change requested by Aidan ("add 1": mixed charts). Spec §2 and §5.8 updated; backlog item removed; CLAUDE.md rule 9 now allows up to two charts.

**Done**
- Reference + TS engine: `run()` / `runEngine()` take one chart or a list of two. Each chart is validated on its own (a rejection carries `chart_index`). Everyone is sized on both; SKUs get a chart label ("Women's M", "Men's 3XL · Short"); `choose_order` / `chooseOrder` take a list of sized tables (exact if the own SKU on any chart is ordered, else one size up on any chart); outside every chart → the shared reason or "outside both charts"; facts name both charts' end sizes. One-chart results are unchanged: all 18 earlier expected files regenerate byte-identical.
- Fixtures 19 (demo crew, men's + women's, 5 SKUs) and 20 (40 men, 3 SKUs). Who is offered which chart (Aidan's decision): a women's chart goes to women only; men's, unisex and unlabeled charts to everyone. Fixture 19: about 20.1 of 35 covered (14.9 exact, 5.1 one size up) vs 19.3 on the men's chart alone; order Men's M · Short 3, Men's L · Regular 4, Men's 2XL · Regular 3, Women's XL 6, Women's 2XL 4. (Measurements-only sizing gave 26.9, but mostly by putting men in women's sizes.) Fixture 20 (all men) now orders men's sizes only. Exhaustive search over 26 candidates takes ~5 s in TS, so the engine fixture tests allow 30 s.
- Pipeline and API: `chart_texts` (two texts) or `chart_text`; both charts are read in parallel, stage details are prefixed "Chart 1:" / "Chart 2:", the response adds `charts`. UI: "+ Add a second chart" textarea, **Try men's + women's** example, "Chart 2: …" on rejections, both parsed charts in the trace. Two pipeline tests (fake parser): fixture 19 end to end, and a rejected second chart reports `chart_index` 1. Suite 104 passed, 9 skipped without a key; lint and typecheck pass.

**Next**
- With a real key: click **Try men's + women's** and check the order and timing live, then deploy.

**Open issues**
- The women-only rule keys off the chart label ("Women's" from the chart name). A women's chart whose name doesn't say so is offered to everyone.
- The LLM summary isn't told the order mixes two charts; the SKU labels carry it.
- "Outside both charts" has no supplier question, so the Next step box falls back to the extra-SKU suggestion for those people.

---

## Inseam prediction (2026-12-10)
**Why**
- Demo day next step: charts that size by inseam (Dickies-style) showed "Not checked: inseam". Spec change requested by Aidan ("add inseam").

**Done**
- Bridge (`notebooks/01_data_bridge.ipynb`): new target `inseam` = ANSUR `crotchheight` − `lateralmalleolusheight` (crotch to ankle bone, how charts measure a body inseam), same ridge model and predictors. Re-ran the notebook locally: every existing column of `bridged_adults.csv`, `heldout_residuals.csv` and the old metrics reproduce exactly; only the inseam column and rows are new. Held-out: MAE 1.89 cm, R² 0.79 (women 1.85, men 1.91). New `gear_ranking` row "Work pants / bibs" (1-inch steps): 71.5% joint within half a step. Weighted mean inseam: women 27.9 in, men 30.2 in.
- Engine (Python + TS): `inseam` is a supported, predicted dim; plausible range 20–40 in. Parser prompt: inseam goes in `dims` only when it's one value or range per size; inseam sold as separate length choices (30/32/34) goes to `unrecognized` as "inseam (length options)".
- Fixtures: `test_partial_inseam_synthetic.json` now has inseam in `dims`; crew 10 renamed `10_mens_chart_with_inseam` (19.7% covered; women mostly smaller than the smallest inseam). The "not checked" case moved to a new sleeve chart (`test_partial_sleeve_synthetic`, crew 18). Other expected files unchanged. Validation card lists inseam. Spec §3–§5, data README and build plan updated. Lint, typecheck, tests pass (100 passed, 9 skipped without a key).

**Next**
- With a real key: run `tests/parse.test.ts` (inseam text → inseam in dims; sleeve text → sleeve unrecognized).

**Open issues**
- An inseam outside the chart reads as "smaller/larger than the smallest/largest size", and the next step then asks for a smaller/larger *size*, not a shorter/longer inseam.
- Inseam as length options (waist × inseam pant charts) isn't supported; it's reported as not checked.

---

## Demo day snapshot (2026-12-10)
- Tag `v1-demo-day` and branch `demo-day` both point at `a14ca30` (last commit before demo day, 2026-12-02). Main since then only changed the README and notebook titles. Use it for before-and-after screenshots: `git checkout v1-demo-day && npm run dev`. Don't commit to the `demo-day` branch.
- Research on the next PPE type (Claude Doc "CrewFit: which PPE to add next"): hi-vis vests now; work pants and bibs next (needs an inseam target in the bridge); harnesses dropped (adjustable, mostly one universal size); gloves, respirators, boots and hard hats out of scope. Men's + women's charts in one order and roster input stay parked for after.

---

## Hi-vis vest example (2026-12-10)
**Why**
- Research after demo day: vests are the clearest second PPE type. They size on body chest only, the model's most reliable prediction (`gear_ranking`: 94.9% within half a step), and need no engine change. Approved by Aidan; CLAUDE.md rule 9 now allows coveralls and hi-vis vests.

**Done**
- Chart `data/charts/cornerstone_csv407_vest.json` (CornerStone CSV407 ANSI 107 Class 2 vest, body chest S 35–37 to 4XL 54–57, from SanMar's spec page) and pasted text `data/fixtures/charts/cornerstone_csv407_vest.txt`, which also includes the page's laid-flat product measurements.
- Crew fixture `17_demo_mixed_crew_hivis_vest` (demo crew, 5 SKUs); expected file from `reference_engine.py`. The other 16 expected files regenerated byte-identical. Result: about 30 of 35 covered (26.6 exact, 3.6 one size up); order M 12, L 7, XL 5, 2XL 4, 3XL 2; 15.5% of women vs 3.1% of men fall outside, mostly smaller than S (2.9 women). Next step: ask the supplier whether a size below S exists.
- Example button **Try a safety vest** (`components/example-buttons.tsx`, `app/page.tsx`). Engine fixture test count 16 → 17. Lint, typecheck and tests pass (99 passed, 8 skipped without an API key).

**Next**
- With a real key: click Try a safety vest and confirm the parser reads the body chest table and ignores the laid-flat product table (not checked here; no key in the cloud session). Then deploy.

**Open issues**
- The vest text was reconstructed from SanMar's page; replace it with an exact copy-paste.
- Vests are worn over clothes; the chart's body chest doesn't account for layering, and the engine doesn't either.

---

## Summary's next step comes from the Next step box (2026-12-02)
**Why**
- The LLM-written summary chose its own next step from the facts, so it could name a different one than the Next step box.

**Done**
- One source: `nextStep` in `lib/llm/fill.ts`. New `withNextStep(summary, result)` appends the box's sentence (`nextStepText`) to the end of a filled summary, or nothing when there is no box. The pipeline applies it to the LLM summary after fill-and-check; `templateExplanation` uses the same call (`templateDraft` no longer contains a next step).
- Explain prompt (`lib/llm/explain.ts`): now 3 to 4 sentences, the "one concrete next step" item is gone, and it says not to write a next step or advice. The `best_add_*` facts are left out of the list the model sees (they only matter for the next step); they are still in `facts`, and no engine facts were added or changed.
- Tests (`tests/pipeline.test.ts`), each for both the LLM and the template summary: last sentence equals the box for the men's example (01), the women's example (07) and fixture 04 (4XL · Regular), said once; fixture 16 has no next step in the summary. Plus: the prompt asks for no next step and the model's input has no `best_add_` facts. Suite 106/106; lint and typecheck pass.
- **Deployed** to https://crewfit-theta.vercel.app (`npx vercel deploy --prod`, deployment `crewfit-hch4tzi7v`). Live check (real key, LLM-written summaries): the summary's last sentence equals the Next step box for the men's example (length below 5'3\"), the women's example (sizes above 2XL) and the men's chart with 30 men, ages 25–60, 4 SKUs (4XL · Regular); with 5 men the summary has no next step and there is no box. Orders unchanged (men's 19 of 35, 11 + 8; women's M 2, L 4, XL 8, 2XL 8). No console errors.

- `docs/spec.md` §6 updated (approved by Aidan): the LLM writes 3–4 sentences and no next step; code chooses the next step (the rule above) and appends it to the summary.

**Next**
- Phase 5: demo readiness (unchanged).

**Open issues**
- The prompt tells the model not to write a next step, but nothing rejects a draft that does anyway; if it did, the summary would carry the model's advice and then the box's sentence.
- Seen live on the 5-person crew: the LLM summary reads the whole-number facts literally ("2 exact and 2 one size up" against 3 covered; a top reason that "applies to 0 people"). Not caused by this change; small crews expose the rounding in `facts`.
- (Closes the first open issue of the entry below.)

---

## Next step: show whichever helps more people (2026-12-02)
**Why**
- The Next step box always showed the supplier question when any outside-the-chart reason existed, even a tiny one, over an extra SKU that would cover more people.

**Done**
- `lib/llm/fill.ts` `nextStep`: two candidates, compared on expected people. (1) The supplier question for the biggest outside-the-chart reason (people in that reason). (2) An extra SKU (people newly covered). A candidate under 1.0 person is ignored; the bigger one is shown; a tie goes to the supplier question; if neither reaches 1.0 there is no Next step box and no next-step sentence in the template. Sentences and the fill-and-check are unchanged.
- **How add-next is ranked (checked):** `choose_order` sorts it by score gain (exact + half credit for one size up), then exact gain, then SKU name. It is *not* sorted by newly covered people, so the next step picks the add-next SKU with the most newly covered (ties: the engine's order) rather than the first. Example, fixture 04: first is XL · Regular (0.0 newly covered, 4.0 exact); the next step names 4XL · Regular (2.3 newly covered).
- The comparison uses the result's one-decimal counts (`outside_chart_by_reason`, `add_next[].adds_covered_expected`), not the whole-number facts, so `templateDraft`, `templateExplanation` and `nextStepText` now take the result (`facts` + `outside_order`) instead of `facts` alone. The engine, the Python reference and the `facts` list are unchanged. `best_add_sku` in `facts` is still the first add-next SKU; the next-step sentence fills `{best_add_sku}` with the SKU it picked.
- New crew fixture `16_small_all_men_no_next_step` (5 men, men's chart: biggest reason 0.2 people, best extra SKU 0.4), expected file generated by `reference_engine.py` (scratch venv); the other 15 expected files regenerated byte-identical.
- Tests (`tests/ui.test.ts`): large outside reason beats small SKU gain (09: 7.2 vs 0.4); large SKU gain beats small outside reason (04: 2.3 vs 1.2); both under 1 → no box (16); 0.9 / 1.0 edges; tie → supplier; most-newly-covered SKU, not the first. Men's and women's examples unchanged (length below 5'3"; sizes above 2XL). Suite 97/97; lint and typecheck pass.
- `docs/design.md`: Next step line updated.
- **Deployed** to https://crewfit-theta.vercel.app (`npx vercel deploy --prod`, deployment `crewfit-178fhlonv`). Live check (real key): men's example 19 of 35 (11 + 8), Next step "length below 5'3\""; women's example M 2, L 4, XL 8, 2XL 8, Next step "sizes above 2XL"; men's chart with 30 men, ages 25–60, 4 SKUs → "If you can add one more SKU, 4XL · Regular helps most."; same crew with 5 people → no Next step box. No console errors.

**What changes for existing cases**
- Only fixture 04 (30 men, men's chart, 4 SKUs): was "ask the supplier whether sizes above 4XL exist" (1.2 people), now "add 4XL · Regular" (2.3 people). All other ok fixtures keep their supplier question.

**Next**
- Phase 5: demo readiness (unchanged).

**Open issues**
- The LLM-written summary picks its own next step from the facts (prompt item 5) and still sees `best_add_sku` = the first add-next SKU, so the collapsed summary can occasionally name a different next step than the box. Fix would be new engine facts (Python + TS + fixtures); not done here.
- The "Would help most if added" list still leads with the score-ranked SKU, so the SKU named in Next step may be second or third in that list (both numbers are shown for each).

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
