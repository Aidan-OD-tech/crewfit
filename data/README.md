# Data

All files are produced offline by the notebooks in `notebooks/` (originally developed under the working name "SizeBridge") or by `scripts/reference_engine.py`. The app only reads them.

## Sources
- **ANSUR II** (2012 U.S. Army Anthropometric Survey, public release): 6,068 soldiers aged 17–58, 93 body measurements. Used only to train the bridge regression. Raw files: `data/source/ANSUR/`.
- **NHANES 2021–23** (CDC; files `BMX_L` body measures, `DEMO_L` demographics): U.S. civilians with survey weights. Raw files: `data/source/NHANES/`.

## Files the app uses

| File | What it is |
|---|---|
| `bridged_adults.csv` | 4,232 NHANES adults aged 18–65 with complete stature, weight, waist, hip, sex, age and exam weight. Measured: `stature`, `weight`, `waist`, `hip`, `upper_arm` (not used as a predictor; may be blank). Predicted by the bridge: `chest`, `sleeve`, `back_len`, `shoulder`, `thigh`, `hand_len`, `hand_br`. Also `w` (survey weight), `female`, `age`, `outside_body_range`, `outside_age_range`, `extrapolated`. Units: cm, kg, years. Full definitions in `data_dictionary.json` |
| `model_metrics.json` | Held-out validation of the bridge (Army test set, 80/20, seed 530), e.g. chest MAE 2.54 cm, R² 0.90; extrapolation shares; gear ranking |
| `data_dictionary.json` | Column definitions and units |
| `heldout_residuals.csv` | Army test-set rows: true, predicted and residual for each predicted measurement (for sensitivity checks and validation) |
| `coverall_results.json` | Population-level results from notebook 02 (men's vs women's coverall chart) |
| `charts/*.json` | Structured charts in the format of `docs/spec.md` §3, as the parser would output them (before normalization). The two Carhartt charts and `cornerstone_csv407_vest.json` (hi-vis vest, body chest only) are real (source noted inside). `carhartt_womens_coverall_cm.json` is the women's chart converted to cm (unit-normalization test; must give the same result). `test_*` charts are **synthetic**: garment (laid flat), glove (hand circumference, in `unrecognized`), implausible (laid-flat numbers labeled as body), inseam (men's chart + an inseam column, now checked), partial (men's chart + `sleeve` in `unrecognized`), no-table (sizes named, nothing measured) and big-and-tall (waist up to 73 in, above the old 70 in ceiling) |
| `fixtures/charts/*.txt` | Pasted-text versions of the charts, as a buyer would paste them (parser tests). The Carhartt texts were reconstructed from the published tables; replace with exact copy-pastes when possible. `carhartt_womens_coverall_cm.txt`, `test_partial_inseam_synthetic.txt` and `test_partial_sleeve_synthetic.txt` are derived test texts; `test_no_table_synthetic.txt` is a size guide with no table |
| `fixtures/crews/*.json` | 20 test cases: crew + chart file (`chart_files` = a mixed order on two charts). 01–02, 04 men's chart; 03, 07, 11 women's chart (07 = second demo example, 11 = cm version of 03); 05, 06, 12 rejections; 08 small crew (zero-unit lines dropped); 09 greedy search (10 SKUs); 10 men's chart with an inseam column (inseam checked); 13 invalid input; 14 no table (repairable `no_table`; the pipeline turns it into "couldn't read"); 15 big-and-tall chart, waist up to 73 in (must be accepted); 16 small all-men crew (no next step); 17 hi-vis vest chart, demo crew (third example); 18 partial chart (sleeve not checked); 19 mixed order, demo crew on the men's + women's charts; 20 mixed order, all-men crew, 3 SKUs |
| `fixtures/crews/expected/*.json` | Reference-engine output for each case (status, order, exact vs one-size-up split, left-out layer incl. reason × sex, confidence, facts). **The app's engine must match these** |

## Key limitations (for UI copy and the portfolio)
- Chest and thigh are **predicted** from a model trained on soldiers; women's chest error is larger (MAE 2.88 vs 2.38 cm for men).
- NHANES waist is measured at the top of the hip bone (iliac crest); vendor waist landmarks may differ.
- About 22% of the weighted population is outside the Army data's body or age range (7% on body size, 15% aged 59–65).
- Crews are simulated from national rates, not measured.
- Validation numbers come from a test split reused during development; treat them as development evidence.
