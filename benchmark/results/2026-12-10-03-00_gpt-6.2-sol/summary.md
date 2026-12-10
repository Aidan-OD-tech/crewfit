# CrewFit benchmark results

Run: 2026-12-10T03:00:16.694Z · model `gpt-6.2-sol` · 3 cases × 3 repeat(s) · systems: crewfit, baseline, crewfit-oracle

![results](chart.svg)

| Metric | crewfit | baseline | crewfit-oracle |
|---|---|---|---|
| Task success, % of runs | 100 | 22.2 | 100 |
| Right call (order vs refuse), % | 100 | 100 | 100 |
| Correct refusals (should refuse) | 0/0 | 0/0 | 0/0 |
| False refusals (should order) | 0/9 | 0/9 | 0/3 |
| Refusal reason matches, % | – | – | – |
| Valid orders (real SKUs, within limit), % | 100 | 66.7 | 100 |
| Near-optimal coverage (≥90% of best), % of should-order runs | 100 | 66.7 | 100 |
| Mean coverage vs best possible | 1 | 0.681 | 1 |
| Honest coverage claim, % of orders | 100 | 22.2 | 100 |
| Mean claim error, people | 0.067 | 9.667 | 0 |
| Chart read exactly, % of orders | 100 | – | 100 |
| LLM explanation passed the number check, % | 100 | – | – |
| Median latency, ms | 10534 | 9022 | 13 |
| API errors | 0 | 0 | 0 |

**Task success by category, %**

| Category | crewfit | baseline | crewfit-oracle |
|---|---|---|---|
| ordinary (0) | – | – | – |
| difficult (3) | 100 | 22.2 | 100 |
| edge (0) | – | – | – |

**Task success per repeat, %**

- crewfit: 100, 100, 100
- baseline: 33.3, 33.3, 0
- crewfit-oracle: 100

## Per case

| Case | Cat. | Expected | crewfit | baseline | crewfit-oracle |
|---|---|---|---|---|---|
| b25 Stress: centimetre values with no unit printed anywhere (the parser has to infer cm from the numbers, or the chart gets wrongly refused) | difficult | order (31.4 covered) | ✅ 3/3 · 5 SKUs, covers 31.4 | ⚠️ 2/3 · 5 SKUs, covers 32.8 | ✅ 1/1 · 5 SKUs, covers 31.4 |
| b26 Stress: numeric chest sizes, and inseam sold as 30/32/34 length options (must not become a per-size inseam or a height length) | difficult | order (23.8 covered) | ✅ 3/3 · 5 SKUs, covers 23.8 | ❌ 0/3 · 5 SKUs, covers 0 | ✅ 1/1 · 5 SKUs, covers 23.8 |
| b27 Stress: body in inches but the Short/Regular/Tall heights in cm (the parser must convert the heights) | difficult | order (19.3 covered) | ✅ 3/3 · 5 SKUs, covers 19.3 | ❌ 0/3 · 5 SKUs, covers 20 | ✅ 1/1 · 5 SKUs, covers 19.3 |

## Failures and notes

- **baseline** b26 (repeat 1): SKUs not on the chart: 38 · 30", 42 · 30", 46 · 30", 42 · 32", 46 · 32"; covers 0 vs 23.8 possible (0%); claimed 25 covered, really 0
- **baseline** b27 (repeat 1): claimed 23 covered, really 20
- **baseline** b26 (repeat 2): SKUs not on the chart: 38 · 30", 42 · 30", 46 · 30", 42 · 32", 46 · 32"; covers 0 vs 23.8 possible (0%); claimed 23 covered, really 0
- **baseline** b27 (repeat 2): claimed 23 covered, really 20
- **baseline** b25 (repeat 3): claimed 35 covered, really 31.4
- **baseline** b26 (repeat 3): SKUs not on the chart: 38 · 30", 42 · 30", 46 · 30", 40 · 32", 44 · 32"; covers 0 vs 23.8 possible (0%); claimed 23 covered, really 0
- **baseline** b27 (repeat 3): claimed 23 covered, really 19.4
