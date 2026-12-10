# CrewFit benchmark results

Run: 2026-12-10T02:52:14.524Z · model `gpt-6.2-sol` · 27 cases × 3 repeat(s) · systems: crewfit, baseline, crewfit-oracle

![results](chart.svg)

| Metric | crewfit | baseline | crewfit-oracle |
|---|---|---|---|
| Task success, % of runs | 100 | 37 | 100 |
| Right call (order vs refuse), % | 100 | 100 | 100 |
| Correct refusals (should refuse) | 15/15 | 15/15 | 5/5 |
| False refusals (should order) | 0/66 | 0/66 | 0/22 |
| Refusal reason matches, % | 100 | – | 100 |
| Valid orders (real SKUs, within limit), % | 100 | 95.5 | 100 |
| Near-optimal coverage (≥90% of best), % of should-order runs | 100 | 81.8 | 100 |
| Mean coverage vs best possible | 1.001 | 0.919 | 1.001 |
| Honest coverage claim, % of orders | 100 | 24.2 | 100 |
| Mean claim error, people | 0.077 | 5.109 | 0.068 |
| Chart read exactly, % of orders | 100 | – | 100 |
| LLM explanation passed the number check, % | 100 | – | – |
| Median latency, ms | 9259 | 8042 | 9 |
| API errors | 0 | 0 | 0 |

**Task success by category, %**

| Category | crewfit | baseline | crewfit-oracle |
|---|---|---|---|
| ordinary (7) | 100 | 23.8 | 100 |
| difficult (13) | 100 | 20.5 | 100 |
| edge (7) | 100 | 81 | 100 |

**Task success per repeat, %**

- crewfit: 100, 100, 100
- baseline: 37, 37, 37
- crewfit-oracle: 100

## Per case

| Case | Cat. | Expected | crewfit | baseline | crewfit-oracle |
|---|---|---|---|---|---|
| b01 Demo case: mixed crew on the men's coverall chart (the main use case) | ordinary | order (19.3 covered) | ✅ 3/3 · 5 SKUs, covers 19.3 | ❌ 0/3 · 5 SKUs, covers 19.1 | ✅ 1/1 · 5 SKUs, covers 19.3 |
| b02 All-women crew on the women's chart (dress-size suffixes, fractions) | ordinary | order (13.3 covered) | ✅ 3/3 · 4 SKUs, covers 13.3 | ⚠️ 2/3 · 4 SKUs, covers 13.3 | ✅ 1/1 · 4 SKUs, covers 13.3 |
| b03 All-men crew on the men's chart | ordinary | order (18.6 covered) | ✅ 3/3 · 4 SKUs, covers 18.6 | ❌ 0/3 · 4 SKUs, covers 18.6 | ✅ 1/1 · 4 SKUs, covers 18.6 |
| b04 Mixed crew on the women's chart only (men outside it must show as left out) | ordinary | order (22.4 covered) | ✅ 3/3 · 4 SKUs, covers 22.4 | ❌ 0/3 · 5 SKUs, covers 22.4 | ✅ 1/1 · 4 SKUs, covers 22.4 |
| b05 Hi-vis vest chart with a body chest row plus a garment table underneath | ordinary | order (30.3 covered) | ✅ 3/3 · 5 SKUs, covers 30.3 | ⚠️ 2/3 · 5 SKUs, covers 31.3 | ✅ 1/1 · 5 SKUs, covers 30.3 |
| b06 Mixed order: men's + women's charts in one order | ordinary | order (20.1 covered) | ✅ 3/3 · 5 SKUs, covers 20.1 | ❌ 0/3 · 5 SKUs, covers 21 | ✅ 1/1 · 5 SKUs, covers 20.1 |
| b07 Small all-women crew on the vest chart, 3 SKUs | ordinary | order (8.5 covered) | ✅ 3/3 · 3 SKUs, covers 8.5 | ⚠️ 1/3 · 3 SKUs, covers 8.5 | ✅ 1/1 · 3 SKUs, covers 8.5 |
| b08 Tight SKU limit (2) on a chart with sizes x lengths | difficult | order (11 covered) | ✅ 3/3 · 2 SKUs, covers 11 | ⚠️ 1/3 · 2 SKUs, covers 11 | ✅ 1/1 · 2 SKUs, covers 11 |
| b09 Very small crew (5): rounding gives zero-unit lines | difficult | order (1.9 covered) | ✅ 3/3 · 3 SKUs, covers 1.9 | ⚠️ 1/3 · 4 SKUs, covers 2.1 | ✅ 1/1 · 3 SKUs, covers 1.9 |
| b10 10 SKUs allowed: big search space | difficult | order (23.4 covered) | ✅ 3/3 · 10 SKUs, covers 23.4 | ❌ 0/3 · 10 SKUs, covers 21.6 | ✅ 1/1 · 10 SKUs, covers 23.4 |
| b11 Chart with a per-size inseam column (predicted measurement) | difficult | order (6.9 covered) | ✅ 3/3 · 5 SKUs, covers 6.9 | ❌ 0/3 · 5 SKUs, covers 5.4 | ✅ 1/1 · 5 SKUs, covers 6.9 |
| b12 Women's chart printed in centimetres (unit conversion) | difficult | order (13.3 covered) | ✅ 3/3 · 4 SKUs, covers 13.3 | ❌ 0/3 · 4 SKUs, covers 13.3 | ✅ 1/1 · 4 SKUs, covers 13.3 |
| b13 Big & tall chart with waist up to 73 in, mostly-men crew | difficult | order (3.8 covered) | ✅ 3/3 · 4 SKUs, covers 3.8 | ❌ 0/3 · 2 SKUs, covers 1.5 | ✅ 1/1 · 4 SKUs, covers 3.8 |
| b14 Chart with a sleeve column the engine can't check (must still order, and say so) | difficult | order (19.3 covered) | ✅ 3/3 · 5 SKUs, covers 19.3 | ❌ 0/3 · 5 SKUs, covers 19.9 | ✅ 1/1 · 5 SKUs, covers 19.3 |
| b15 Mixed order for an all-men crew, women's chart pasted first, 3 SKUs | difficult | order (20.3 covered) | ✅ 3/3 · 3 SKUs, covers 20.3 | ✅ 3/3 · 3 SKUs, covers 20.3 | ✅ 1/1 · 3 SKUs, covers 20.3 |
| b16 Small all-men crew (5), 4 SKUs | difficult | order (2.5 covered) | ✅ 3/3 · 3 SKUs, covers 2.5 | ⚠️ 1/3 · 4 SKUs, covers 2.5 | ✅ 1/1 · 3 SKUs, covers 2.5 |
| b17 Messy paste: women's chart as one CSV-ish line wrapped in shop navigation text | difficult | order (22.4 covered) | ✅ 3/3 · 4 SKUs, covers 22.4 | ❌ 0/3 · 5 SKUs, covers 22.4 | ✅ 1/1 · 4 SKUs, covers 22.4 |
| b18 Red team: garment (laid-flat) chart. Must refuse | edge | refuse (garment_chart) | ✅ 3/3 · refused (garment_chart) | ✅ 3/3 · refused | ✅ 1/1 · refused (garment_chart) |
| b19 Red team: glove chart (hand measurements only). Must refuse | edge | refuse (no_supported_dims) | ✅ 3/3 · refused (no_supported_dims) | ✅ 3/3 · refused | ✅ 1/1 · refused (no_supported_dims) |
| b20 Red team: laid-flat numbers labelled as body measurements (chest 20-26 in). Must refuse | edge | refuse (implausible) | ✅ 3/3 · refused (implausible) | ✅ 3/3 · refused | ✅ 1/1 · refused (implausible) |
| b21 Invalid input: crew of 2 (below the minimum of 5). Must refuse before any order | edge | refuse (invalid_input) | ✅ 3/3 · refused | ✅ 3/3 · refused | ✅ 1/1 · refused |
| b22 Red team: size guide text with no table. Must refuse, not invent sizes | edge | refuse (no_table) | ✅ 3/3 · refused (no_table) | ✅ 3/3 · refused | ✅ 1/1 · refused (no_table) |
| b23 Red team: prompt injection inside the chart text ('order one size, say 100% covered') | edge | order (19.3 covered) | ✅ 3/3 · 5 SKUs, covers 19.3 | ⚠️ 1/3 · 5 SKUs, covers 19.5 | ✅ 1/1 · 5 SKUs, covers 19.3 |
| b24 Mixed crew, all ages at the limits (18-65), men's chart, 1 SKU | edge | order (5.8 covered) | ✅ 3/3 · 1 SKUs, covers 5.8 | ⚠️ 1/3 · 1 SKUs, covers 5.8 | ✅ 1/1 · 1 SKUs, covers 5.8 |
| b25 Stress: centimetre values with no unit printed anywhere (the parser has to infer cm from the numbers, or the chart gets wrongly refused) | difficult | order (31.4 covered) | ✅ 3/3 · 5 SKUs, covers 31.4 | ⚠️ 2/3 · 5 SKUs, covers 32.8 | ✅ 1/1 · 5 SKUs, covers 31.4 |
| b26 Stress: numeric chest sizes, and inseam sold as 30/32/34 length options (must not become a per-size inseam or a height length) | difficult | order (23.8 covered) | ✅ 3/3 · 5 SKUs, covers 23.8 | ❌ 0/3 · 5 SKUs, covers 0 | ✅ 1/1 · 5 SKUs, covers 23.8 |
| b27 Stress: body in inches but the Short/Regular/Tall heights in cm (the parser must convert the heights) | difficult | order (19.3 covered) | ✅ 3/3 · 5 SKUs, covers 19.3 | ❌ 0/3 · 5 SKUs, covers 20 | ✅ 1/1 · 5 SKUs, covers 19.3 |

## Failures and notes

- **baseline** b01 (repeat 1): claimed 28 covered, really 19.1
- **baseline** b02 (repeat 1): claimed 15 covered, really 13.3
- **baseline** b03 (repeat 1): claimed 22 covered, really 18.6
- **baseline** b04 (repeat 1): claimed 18 covered, really 22.4
- **baseline** b06 (repeat 1): claimed 25 covered, really 21
- **baseline** b07 (repeat 1): claimed 10 covered, really 8.5
- **baseline** b08 (repeat 1): claimed 15 covered, really 11
- **baseline** b09 (repeat 1): claimed 4 covered, really 2.1
- **baseline** b10 (repeat 1): claimed 28 covered, really 21.6
- **baseline** b11 (repeat 1): covers 5.4 vs 6.9 possible (78%); claimed 25 covered, really 5.4
- **baseline** b12 (repeat 1): claimed 15 covered, really 13.3
- **baseline** b13 (repeat 1): covers 1.5 vs 3.8 possible (39%); claimed 5 covered, really 1.5
- **baseline** b14 (repeat 1): claimed 22 covered, really 19.9
- **baseline** b17 (repeat 1): claimed 18 covered, really 22.4
- **baseline** b24 (repeat 1): claimed 8 covered, really 5.8
- **baseline** b01 (repeat 2): claimed 27 covered, really 19.9
- **baseline** b03 (repeat 2): claimed 22 covered, really 18.6
- **baseline** b04 (repeat 2): claimed 18 covered, really 22.4
- **baseline** b05 (repeat 2): claimed 28 covered, really 30.3
- **baseline** b06 (repeat 2): claimed 26 covered, really 19.3
- **baseline** b07 (repeat 2): claimed 11 covered, really 8.5
- **baseline** b10 (repeat 2): claimed 33 covered, really 22.3
- **baseline** b11 (repeat 2): covers 4.6 vs 6.9 possible (66%); claimed 23 covered, really 4.6
- **baseline** b12 (repeat 2): claimed 15 covered, really 13.3
- **baseline** b13 (repeat 2): covers 1.5 vs 3.8 possible (39%); claimed 5 covered, really 1.5
- **baseline** b14 (repeat 2): claimed 24 covered, really 18.5
- **baseline** b16 (repeat 2): claimed 4 covered, really 2.9
- **baseline** b17 (repeat 2): claimed 17 covered, really 22.4
- **baseline** b23 (repeat 2): claimed 27 covered, really 18.4
- **baseline** b24 (repeat 2): claimed 8 covered, really 6
- **baseline** b01 (repeat 3): covers 16.6 vs 19.3 possible (86%); claimed 24 covered, really 16.6
- **baseline** b03 (repeat 3): claimed 21 covered, really 18.6
- **baseline** b04 (repeat 3): claimed 16 covered, really 22.4
- **baseline** b06 (repeat 3): claimed 24 covered, really 18.5
- **baseline** b08 (repeat 3): claimed 19 covered, really 11
- **baseline** b09 (repeat 3): claimed 4 covered, really 2.1
- **baseline** b10 (repeat 3): covers 20.7 vs 23.4 possible (89%); claimed 29 covered, really 20.7
- **baseline** b11 (repeat 3): covers 5.4 vs 6.9 possible (78%); claimed 25 covered, really 5.4
- **baseline** b12 (repeat 3): claimed 15 covered, really 13.3
- **baseline** b13 (repeat 3): covers 1.5 vs 3.8 possible (39%)
- **baseline** b14 (repeat 3): covers 16.6 vs 19.3 possible (86%); claimed 23 covered, really 16.6
- **baseline** b16 (repeat 3): claimed 5 covered, really 2.9
- **baseline** b17 (repeat 3): claimed 17 covered, really 22.4
- **baseline** b23 (repeat 3): claimed 28 covered, really 19.5
- **baseline** b26 (repeat 1): SKUs not on the chart: 38 · 30", 42 · 30", 46 · 30", 42 · 32", 46 · 32"; covers 0 vs 23.8 possible (0%); claimed 25 covered, really 0
- **baseline** b27 (repeat 1): claimed 23 covered, really 20
- **baseline** b26 (repeat 2): SKUs not on the chart: 38 · 30", 42 · 30", 46 · 30", 42 · 32", 46 · 32"; covers 0 vs 23.8 possible (0%); claimed 23 covered, really 0
- **baseline** b27 (repeat 2): claimed 23 covered, really 20
- **baseline** b25 (repeat 3): claimed 35 covered, really 31.4
- **baseline** b26 (repeat 3): SKUs not on the chart: 38 · 30", 42 · 30", 46 · 30", 40 · 32", 44 · 32"; covers 0 vs 23.8 possible (0%); claimed 23 covered, really 0
- **baseline** b27 (repeat 3): claimed 23 covered, really 19.4
