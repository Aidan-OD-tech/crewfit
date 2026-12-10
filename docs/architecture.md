# Architecture

## System diagram (course template, populated)

Image for the portfolio and slides: [`docs/system-diagram.svg`](system-diagram.svg) (PNG: `docs/system-diagram.png`).

```
 Buyer input (text)
 crew: headcount, % women, ages, max SKUs
 size chart(s): pasted text, one chart or two (e.g. men's + women's)
 gear: coveralls or hi-vis vests (any body-size chart with supported measurements)
        │
        ▼
 Web UI (Next.js, React) ──POST /api/plan──►  Backend (Next.js route handlers, Node)
   · result: order + exact vs                  │  agent pipeline, per chart in parallel:
     one-size-up split, who's left out,        │  parse → normalize → validate (→ repair once | reject)
     next step, "How this was worked out"      │  then: simulate → size (each chart) → order → summarize
   · copy order (text / spreadsheet)           │        → explain → fill_and_check (→ template)
   · edit order (+/−, add, remove, reset)      │
        └──────POST /api/rescore──────────────►│  engine only (no LLM): re-validate charts, score the
                                                │  buyer's chosen SKUs on the same simulated crew
              ┌─────────────────────────────────┼──────────────────────────────┐
              ▼                                 ▼                              ▼
     LLM (OpenAI API)                   Engine (TypeScript)              Dataset + ML outputs
     · parse chart → JSON               · normalize units, validate      · bridged_adults.csv:
       (title, cut, sizes, ranges)        (garment / implausible /         NHANES 2021–23 adults (18–65)
     · one repair retry                    unsupported → reject)           with survey weights
     · explain with {placeholders}      · simulate crew from NHANES      · ridge regression bridge
              ▲                         · size everyone on each chart      (trained on ANSUR II):
              │                           (women's cut → women only)       predicted chest, thigh,
              │                         · choose order ≤ max SKUs          inseam (+ others)
              │                           across both charts' SKUs       · model_metrics.json
              │                           (exact, one size up = half)      (held-out validation)
              └──── facts (named values) ─┘ · who's left out (reason × sex)
```

**ML model:** ridge regression (with sex interactions) trained on ANSUR II, predicting chest, thigh, inseam and other garment measurements from stature, weight, waist, hip, sex and age. Trained offline in `notebooks/01_data_bridge.ipynb`; the app reads its predictions from `bridged_adults.csv`. No model runs in the browser or at request time. It affects a result whenever a chart sizes by a predicted measurement: the women's coverall (bust → predicted chest), the hi-vis vest (chest only) and any chart with an inseam column. The men's coverall chart uses measured dims only, and the UI says which kind each result used.

**Agent:** a fixed pipeline with routing (reject vs repair vs continue, per chart), one bounded retry, the engine as a tool, and a fill-and-check step on the explanation (see `docs/spec.md` §7). Every stage is recorded in `stages[]` and shown under "How this was worked out".

**Editable order:** the recommendation is a starting point. Adding or removing a size calls `POST /api/rescore`, which runs only the engine on the charts already read (no LLM call), so the coverage numbers for an edited order still come from code.

## Suggested file layout

```
app/
  page.tsx                 single-page app (inputs + results)
  api/plan/route.ts        POST: runs the pipeline, returns result + stages[]
components/
  ui/                      shadcn components (themed by tokens)
  crew-form.tsx  chart-input.tsx  order-table.tsx  left-out-panel.tsx
  confidence-card.tsx  pipeline-steps.tsx  validation-card.tsx
lib/
  engine/                  pure TypeScript, no React or network code
    population.ts          load + cache data/bridged_adults.csv
    crew.ts                crew-input validation
    chart.ts               normalize + validate (spec §4)
    simulate.ts  size.ts  order.ts  summarize.ts  facts.ts  types.ts
  llm/
    parse-chart.ts         prompt + JSON schema + repair retry
    explain.ts             placeholder prompt + fill-and-check + template fallback
  pipeline.ts              orchestrates the stages, records stages[]
styles/tokens.css          design tokens (colors, type, spacing, radius)
tests/
  engine.test.ts           fixtures → expected JSON (incl. validation + rejections)
  parse.test.ts            text fixtures → structured charts (needs API key)
  explain.test.ts          fill-and-check rules
data/  scripts/  notebooks/  docs/
```

## API contract

`POST /api/plan`

```json
{ "crew": { "headcount": 35, "pct_women": 60, "age_min": 22, "age_max": 55, "max_skus": 5 },
  "chart_text": "…pasted text…" }          // or "chart_texts": ["…men's…", "…women's…"] (two charts)
```

One JSON response (no streaming):

```json
{ "status": "ok",
  "chart": {…parsed + normalized chart…},
  "result": {…engine result, incl. facts…},
  "explanation": "…filled text…",
  "explanation_source": "llm" | "template",
  "stages": [ { "stage": "parse_chart" | "normalize" | "validate_chart" | "repair_parse" | "simulate"
                         | "size" | "order" | "summarize" | "explain" | "fill_and_check",
                "status": "done" | "failed" | "skipped",
                "detail": "short human-readable note, e.g. 'body chart; inseam not checked'",
                "ms": 1234 } ] }
```

A mixed order (two charts) also returns `charts: [{label, name}]`; every SKU is prefixed with its chart's label ("Women's M", "Men's L · Short"), and a rejection says which chart (`chart_index`).

`POST /api/rescore` takes `{crew, charts, skus}` (the charts as returned by `/api/plan`) and returns the engine result for exactly those SKUs. No LLM.

Other final statuses: `{ "status": "rejected", "reason_code": "…", "reason": "…", "chart": {…if parsed…}, "stages": [...] }`, `{ "status": "unreadable", "problems": [...], "stages": [...] }`, `{ "status": "invalid_input", "errors": [...] }`.

## Performance notes

- `bridged_adults.csv` is ~4,200 rows. Parse once per server instance and cache.
- Exhaustive order search: at most C(21, 5) ≈ 20k combinations for the men's coverall chart. Fast enough; use bitsets or typed arrays if needed. Max SKUs 10 on that chart goes greedy.
- The reference engine takes about a second per case in Python; the TS version should be well under a second.

## Environment

`.env.local` (never committed): `OPENAI_API_KEY`, `OPENAI_MODEL`. See `.env.example`.
Deploy target: Vercel (from Phase 3). Add the same variables there. `data/` must be included in the deployment (read with `fs` from the project root, or import JSON at build time); verify on the deployed URL, not only locally.
