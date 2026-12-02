# Progress log

Agents: update this at the end of every phase. Newest entry on top. Keep entries short: **Done · Next · Open issues**.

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
