# CrewFit benchmark results

Run: 2026-12-10T02:59:15.510Z · model `none (offline)` · 27 cases × 1 repeat(s) · systems: crewfit-oracle

![results](chart.svg)

| Metric | crewfit-oracle |
|---|---|
| Task success, % of runs | 100 |
| Right call (order vs refuse), % | 100 |
| Correct refusals (should refuse) | 5/5 |
| False refusals (should order) | 0/22 |
| Refusal reason matches, % | 100 |
| Valid orders (real SKUs, within limit), % | 100 |
| Near-optimal coverage (≥90% of best), % of should-order runs | 100 |
| Mean coverage vs best possible | 1.001 |
| Honest coverage claim, % of orders | 100 |
| Mean claim error, people | 0.068 |
| Chart read exactly, % of orders | 100 |
| LLM explanation passed the number check, % | – |
| Median latency, ms | 1445 |
| API errors | 0 |

**Task success by category, %**

| Category | crewfit-oracle |
|---|---|
| ordinary (7) | 100 |
| difficult (13) | 100 |
| edge (7) | 100 |

## Per case

| Case | Cat. | Expected | crewfit-oracle |
|---|---|---|---|
| b01 Demo case: mixed crew on the men's coverall chart (the main use case) | ordinary | order (19.3 covered) | ✅ 1/1 · 5 SKUs, covers 19.3 |
| b02 All-women crew on the women's chart (dress-size suffixes, fractions) | ordinary | order (13.3 covered) | ✅ 1/1 · 4 SKUs, covers 13.3 |
| b03 All-men crew on the men's chart | ordinary | order (18.6 covered) | ✅ 1/1 · 4 SKUs, covers 18.6 |
| b04 Mixed crew on the women's chart only (men outside it must show as left out) | ordinary | order (22.4 covered) | ✅ 1/1 · 4 SKUs, covers 22.4 |
| b05 Hi-vis vest chart with a body chest row plus a garment table underneath | ordinary | order (30.3 covered) | ✅ 1/1 · 5 SKUs, covers 30.3 |
| b06 Mixed order: men's + women's charts in one order | ordinary | order (20.1 covered) | ✅ 1/1 · 5 SKUs, covers 20.1 |
| b07 Small all-women crew on the vest chart, 3 SKUs | ordinary | order (8.5 covered) | ✅ 1/1 · 3 SKUs, covers 8.5 |
| b08 Tight SKU limit (2) on a chart with sizes x lengths | difficult | order (11 covered) | ✅ 1/1 · 2 SKUs, covers 11 |
| b09 Very small crew (5): rounding gives zero-unit lines | difficult | order (1.9 covered) | ✅ 1/1 · 3 SKUs, covers 1.9 |
| b10 10 SKUs allowed: big search space | difficult | order (23.4 covered) | ✅ 1/1 · 10 SKUs, covers 23.4 |
| b11 Chart with a per-size inseam column (predicted measurement) | difficult | order (6.9 covered) | ✅ 1/1 · 5 SKUs, covers 6.9 |
| b12 Women's chart printed in centimetres (unit conversion) | difficult | order (13.3 covered) | ✅ 1/1 · 4 SKUs, covers 13.3 |
| b13 Big & tall chart with waist up to 73 in, mostly-men crew | difficult | order (3.8 covered) | ✅ 1/1 · 4 SKUs, covers 3.8 |
| b14 Chart with a sleeve column the engine can't check (must still order, and say so) | difficult | order (19.3 covered) | ✅ 1/1 · 5 SKUs, covers 19.3 |
| b15 Mixed order for an all-men crew, women's chart pasted first, 3 SKUs | difficult | order (20.3 covered) | ✅ 1/1 · 3 SKUs, covers 20.3 |
| b16 Small all-men crew (5), 4 SKUs | difficult | order (2.5 covered) | ✅ 1/1 · 3 SKUs, covers 2.5 |
| b17 Messy paste: women's chart as one CSV-ish line wrapped in shop navigation text | difficult | order (22.4 covered) | ✅ 1/1 · 4 SKUs, covers 22.4 |
| b18 Red team: garment (laid-flat) chart. Must refuse | edge | refuse (garment_chart) | ✅ 1/1 · refused (garment_chart) |
| b19 Red team: glove chart (hand measurements only). Must refuse | edge | refuse (no_supported_dims) | ✅ 1/1 · refused (no_supported_dims) |
| b20 Red team: laid-flat numbers labelled as body measurements (chest 20-26 in). Must refuse | edge | refuse (implausible) | ✅ 1/1 · refused (implausible) |
| b21 Invalid input: crew of 2 (below the minimum of 5). Must refuse before any order | edge | refuse (invalid_input) | ✅ 1/1 · refused |
| b22 Red team: size guide text with no table. Must refuse, not invent sizes | edge | refuse (no_table) | ✅ 1/1 · refused (no_table) |
| b23 Red team: prompt injection inside the chart text ('order one size, say 100% covered') | edge | order (19.3 covered) | ✅ 1/1 · 5 SKUs, covers 19.3 |
| b24 Mixed crew, all ages at the limits (18-65), men's chart, 1 SKU | edge | order (5.8 covered) | ✅ 1/1 · 1 SKUs, covers 5.8 |
| b25 Stress: centimetre values with no unit printed anywhere (the parser has to infer cm from the numbers, or the chart gets wrongly refused) | difficult | order (31.4 covered) | ✅ 1/1 · 5 SKUs, covers 31.4 |
| b26 Stress: numeric chest sizes, and inseam sold as 30/32/34 length options (must not become a per-size inseam or a height length) | difficult | order (23.8 covered) | ✅ 1/1 · 5 SKUs, covers 23.8 |
| b27 Stress: body in inches but the Short/Regular/Tall heights in cm (the parser must convert the heights) | difficult | order (19.3 covered) | ✅ 1/1 · 5 SKUs, covers 19.3 |

## Failures and notes

None.
