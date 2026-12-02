# Architecture

## System diagram (course template, populated)

```
 Buyer input (text)
 crew: headcount, % women, ages, max SKUs
 size chart: pasted text
        │
        ▼
 Web UI (Next.js, React)  ──POST /api/plan──►  Backend (Next.js route handler, Node)
                                                  │  pipeline: parse → normalize → validate
                                                  │  (→ repair once | reject) → engine → explain → fill_and_check
              ┌───────────────────────────────────┼──────────────────────────────┐
              ▼                                   ▼                              ▼
     LLM (OpenAI API)                     Engine (TypeScript)            Dataset + ML outputs
     · parse chart → JSON                 · normalize + validate chart   · bridged_adults.csv:
     · one repair retry                   · simulate crew                  NHANES 2021–23 adults
     · explain with {placeholders}        · size people                    + ridge-predicted chest,
              ▲                           · choose order (exact first,     thigh (trained on ANSUR II)
              │                             one size up at half credit)  · model_metrics.json
              │                           · who's left out (reason × sex) (held-out validation)
              └──── facts (named values) ─┘ · facts for the explanation
```

**ML model:** ridge regression (sex interactions) trained on ANSUR II, predicting chest, thigh and other garment measurements from stature, weight, waist, hip, sex and age. Trained offline in `notebooks/01_data_bridge.ipynb`; the app reads its predictions from `bridged_adults.csv`. No model runs in the browser or at request time. It affects a result whenever a chart sizes by chest or thigh (e.g. the women's coverall example); the men's coverall chart uses measured dims only, and the UI says so.

**Agent:** a fixed pipeline with routing (reject vs repair vs continue), one bounded retry, and a fill-and-check step on the explanation (see `docs/spec.md` §7).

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
  "chart_text": "…pasted text…" }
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

Other final statuses: `{ "status": "rejected", "reason_code": "…", "reason": "…", "chart": {…if parsed…}, "stages": [...] }`, `{ "status": "unreadable", "problems": [...], "stages": [...] }`, `{ "status": "invalid_input", "errors": [...] }`.

## Performance notes

- `bridged_adults.csv` is ~4,200 rows. Parse once per server instance and cache.
- Exhaustive order search: at most C(21, 5) ≈ 20k combinations for the men's coverall chart. Fast enough; use bitsets or typed arrays if needed. Max SKUs 10 on that chart goes greedy.
- The reference engine takes about a second per case in Python; the TS version should be well under a second.

## Environment

`.env.local` (never committed): `OPENAI_API_KEY`, `OPENAI_MODEL`. See `.env.example`.
Deploy target: Vercel (from Phase 3). Add the same variables there. `data/` must be included in the deployment (read with `fs` from the project root, or import JSON at build time); verify on the deployed URL, not only locally.
