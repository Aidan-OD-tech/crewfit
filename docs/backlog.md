# Backlog (out of scope for now)

Don't build these unless the user asks. Kept here so good ideas aren't lost.

- **Mix charts in one order** (men's and women's cuts, or two vendors). Size everyone on each chart separately, then let the optimizer choose SKUs from the combined list, so the order can mix "Women's M" and "Men's L · Short" purely by measurements. A moderate engine change (two charts per run, combined candidate list), not a rebuild. Strong idea for the final.
- **Unisex single-chart demo option.** DuPont Tyvek coveralls publish one unisex table with "fits chest" and "fits height" columns next to garment columns (chest width, inseam). It would size everyone on one chart, use the predicted chest, and test the parser's body-vs-garment column handling. Verify the current data sheet before using it.
- **Low-confidence mode for gloves and other weakly predicted gear.** Instead of rejecting, answer with a clear warning ("hand sizes are estimated; roughly half the crew could land in the wrong size, so plan a try-on"). Needs a hand-length chart mapping; hand circumference stays unsupported.
- **Roster input.** Let buyers enter real heights, waists and hips (or upload a CSV) so the order is built on actual people, catching outliers the simulation can't.
- **Buffer stock suggestion** when the crew is only described, not measured.
- **Live streaming of pipeline stages** (cut for the demo: one response with `stages[]` instead).
- **Instant SKU-limit reruns** (change max SKUs and re-run only the engine, no LLM call).
- **In-app "How it works" diagram modal** (the slides and portfolio carry the diagram).
- **Fall-arrest harnesses.** High-stakes; chart conventions vary (height × weight grids, overlapping adjustable ranges, wearer load limits vs product weight). Needs a verified chart per model.
- **Lab coats.** Fits the lab-manager audience, but close size steps make chest predictions less reliable; only with a chest + hip body chart.
- **Screenshot / image upload** of size charts.
- **Prices and minimum order quantities.** Skipped because negotiated prices vary by buyer; the trade-off is shown in SKUs and people instead.
- **Survey uncertainty intervals** (NHANES `SDMVSTRA` / `SDMVPSU`) and residual-resampling sensitivity on coverage.
- **Vest validation view.** Predicted vs measured chest agreement on a real vest chart (CornerStone CSV101: ~85% same result on Army test data) as a validation slide or panel.
