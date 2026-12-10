# CrewFit product spec

Ask the user before changing anything in this file. The Python reference engine (`scripts/reference_engine.py`) implements sections 4–6 exactly (normalize, validate, engine, facts). The app must match it.

## 1. User and situation

- **User:** someone ordering PPE or workwear in bulk for a crew: a safety manager, lab manager, facilities or procurement lead.
- **Situation:** they have a vendor in mind and the vendor's published size chart, but not every worker's measurements. They need to decide **which sizes and lengths to buy, and how many of each**, without ordering a dozen different SKUs.
- **Problem:** size charts are often built around a narrow body range. Smaller, shorter, larger and many women's bodies fall off the chart. Buyers find out after the order arrives.
- **Successful interaction:** in under a minute, the buyer gets an order they could place, sees how much of the crew it covers (and how many of those get their exact size vs one size up), learns who it leaves out and why, and knows the single next SKU that would help most.

The result has two layers:
1. **The order:** covers most of the crew. It says plainly how many get their ideal size and how many get one size up (candidates for a try-on).
2. **The risk layer:** people the order leaves out: those whose size wasn't ordered, and those no size on the chart fits at all, by reason and by sex.

## 2. Inputs

| Input | Modality | Rules |
|---|---|---|
| Headcount | whole number | 5–500 (below 5, size people individually; the simulation estimates rates, not individuals) |
| Share of women | whole number (%) | 0–100 |
| Age range | two whole numbers | within 18–65 (the data's range); min ≤ max |
| Max SKUs | whole number | 1–10. One SKU = one size in one length (e.g. "L · Short") |
| Size chart | pasted text | A vendor's body-size chart copied from a web page. Inches or cm |
| Second chart (optional) | pasted text | A second body-size chart for a **mixed order**, e.g. the women's cut of the same garment. Same rules |

Defaults for the demo: 35 people, 60% women, ages 22–55, max 5 SKUs.

No prices, budgets, rosters or images (see backlog). At most two charts per order.

## 3. Chart parsing (LLM step)

Contract: **parse (LLM) → normalize (code) → validate (code) → engine (code)**. The parser only transcribes; all conversion and checking happen in code.

The LLM converts pasted text into this JSON. Use structured outputs / JSON schema mode.

```json
{
  "name": "string, vendor and product if stated, else 'Pasted chart'",
  "units": "in | cm",
  "weight_units": "lb | kg | null",
  "measure": "body | garment | unclear",
  "sizes": ["S", "M", "L"],
  "dims": { "<supported dim>": [[lo, hi], [lo, hi], [lo, hi]] },
  "lengths_height_in": { "Short": [63, 67], "Regular": [67, 71] } | null,
  "rules": ["between sizes: buy the larger size"],
  "unrecognized": ["sleeve", "hand circumference"],
  "parse_notes": "string: anything ambiguous"
}
```

**Supported dims:** `chest` (also "bust"), `waist`, `hip` (also "seat"), `thigh`, `inseam` (body inseam, crotch to ankle; only when the chart gives one value or range per size), `stature` (height), `weight`. **Only these go in `dims`.** Every other measurement the chart lists goes in `unrecognized` (by name, no numbers) and is reported as "not checked".

Parsing rules for the prompt:
- One range per size per dim, in size order (smallest first). A single value becomes `[v, v]`. Fractions like "38 1/2" become 38.5.
- Charts with two rows per size (e.g. waist 28 and 30 for Small) become one range `[28, 30]`.
- Size labels: use the common short form when the chart spells it out (X-SMALL → XS, SMALL → S, MEDIUM → M, LARGE → L, XXL → 2XL); drop numeric dress-size suffixes ("SMALL 4-6" → S) and mention them in `parse_notes`. Otherwise keep the label as printed.
- `units` is the unit of the body dims as printed. `weight_units` is separate (`lb` or `kg`; null if no weight column). Don't convert; code does.
- Height-based length options (Short / Regular / Tall with height ranges) go in `lengths_height_in`, **converted to inches** by the parser (5'3" → 63; 160 cm → 63.0), shortest option first.
- `measure` is `garment` when the chart describes the garment itself ("laid flat", "1/2 chest", "product measurements", "body length" of the garment). `unclear` if it can't tell. A chart with both body columns ("fits chest") and garment columns ("chest width") is `body`: use only the body columns and list the garment columns in `unrecognized`.
- Never invent sizes or numbers that aren't in the text.

## 4. Normalize and validate (code, after parsing)

**Normalize:** body dims in cm → inches (÷ 2.54); weight in kg → lb (× 2.20462); `lengths_height_in` is already inches and is left alone. Round normalized values to 0.01 so a cm chart and its inch original give identical results.

**Validate** (in this order). Two kinds of failure:
- **Repairable** (the parse went wrong): the pipeline retries the parse **once**, passing the specific errors, then re-normalizes and re-validates. If it still fails: "couldn't read this chart", with what's wrong.
- **Reject** (the chart is the wrong kind): stop immediately, no retry, show the message.

| Check | Kind | Message / action |
|---|---|---|
| JSON doesn't match the schema | Repairable | |
| **No table:** nothing measured at all (no `dims`, nothing in `unrecognized`). Checked before the `measure` checks below, so text without a size table never reads as a wrong-kind chart | Repairable | "No size table found: the text has no body measurements." (`no_table`); after the retry the UI shows "Couldn't find a size table in that text" |
| `measure` is `garment` | Reject | "This looks like a garment chart (the item measured, e.g. laid flat), not a body-size chart. Paste the chart for the wearer's body measurements." |
| `measure` is `unclear` | Reject | "Couldn't tell whether this chart describes the wearer's body or the garment…" |
| An unsupported measurement is in `dims` | Repairable | (move it to `unrecognized`) |
| No supported dims | Reject | "This chart sizes by *hand circumference*. CrewFit can't estimate those measurements from the data it uses, so it won't guess." |
| No sizes; duplicate size labels; a dim without exactly one range per size; lo > hi; ranges decrease across sizes; length options not shortest-to-tallest | Repairable | |
| Implausible body values: any upper bound outside chest 28–90 in, hip 28–90, waist 22–90, thigh 14–40, inseam 20–40; length heights outside 48–84 in | Reject | "The chest values (20–26 in) aren't plausible body measurements. This may be a garment chart or a misread table; please check it." |
| Some `unrecognized` measurements | Continue | Listed as "not checked" next to the coverage headline |

Gaps between sizes are allowed (a value in a gap gets the larger size, §5).

## 5. Engine (code: must match the reference)

All numbers shown in the UI come from here.

1. **Simulate the crew.** Take NHANES adults in the age range from `data/bridged_adults.csv`. Rescale survey weights `w` **within each sex** so women total `pct_women` and men the rest. Result: a weighted population; expected counts = weight × headcount. Deterministic, with no random sampling.
2. **Size each simulated person** on every supported dim the chart has (heights in inches = cm / 2.54; weight in lb = kg × 2.20462):
   - Below the smallest size's lower bound → *smaller than the smallest size*.
   - Above the largest size's upper bound → *larger than the largest size*.
   - Otherwise the smallest size whose upper bound ≥ the value. A value in a gap between sizes gets the larger size.
   - Person's size = the **largest** size across dims ("size to the largest part of the body").
   - If the dims land 2+ sizes apart, the person is still sized (to the largest) but flagged **loose somewhere**.
   - Length (if the chart lists heights): the first option whose upper height bound ≥ height. Shorter than the shortest option's lower bound → *shorter than the shortest length*; taller than the tallest upper bound → *taller than the tallest length*.
   - Their size = size + length, e.g. "L · Short" (their **exact** SKU).
3. **Choose the order (optimization).** Each person who fits the chart can wear their exact SKU or **one size up in the same length**. A one-size-up fit counts as **half** an exact fit (`UP_CREDIT = 0.5`). Choose up to `max_skus` SKUs to maximize *exact share + 0.5 × one-size-up share*. This keeps coverage high but makes exact fits win close calls, so the order doesn't skip sizes just to lean on "one size up".
   - Exhaustive search when C(candidates, k) ≤ 200,000; otherwise greedy (add the SKU with the best score, one at a time).
   - Ties (both methods): more exact share, then the first combination in sorted SKU-name order. Scores are rounded to 12 decimals before comparing.
4. **Quantities.** Assign each covered person to their exact SKU if ordered, else one size up. Quantities = expected people per SKU, rounded with largest remainder (ties to the earlier SKU) so they sum to the rounded covered total. **Lines that round to 0 units are dropped.** The order is listed in chart size order, then length order. `units_ordered` is the sum of quantities; `covered_expected` stays an expected (decimal) count.
5. **Layer 2: who's left out.**
   - *Fits the chart but their size isn't in the order:* expected count, plus up to 3 SKUs that would most improve the score if added **one at a time** (each is an alternative that requires raising the cap), with expected people newly covered and newly in their exact size.
   - *Outside the chart entirely:* expected count by reason, **by reason × sex** (expected women and men), and the % of women and % of men outside the chart (denominator: all simulated women / men).
6. **Confidence.** Predicted dims used (`chest`, `thigh`, `inseam` are predicted; the rest are measured) and `measured_dims_only`; the % of the simulated crew outside the Army data's body or age range; `not_checked` (= the chart's `unrecognized`); the order method (exhaustive/greedy); and the standing note that the crew is simulated from national data.
7. **Facts.** A flat dictionary of named, pre-formatted values for the explanation (e.g. `covered_people`, `exact_people`, `one_size_up_people`, `covered_pct_women`, `top_outside_reason`, `shortest_length_starts` = `5'3"`). Built only from the result and the validated chart.

8. **Mixed order (two charts).** Each chart is parsed, normalized and validated on its own; if either is rejected or unreadable, stop and say which chart (`chart_index`). Every person is sized on **each** chart. SKUs are prefixed with a chart label taken from the chart's name ("Women's", "Men's", "Unisex", else "Chart 1" / "Chart 2"; duplicates fall back to Chart 1 / Chart 2), e.g. "Women's M", "Men's L · Short". The candidate SKUs are the union. A person counts as exact if their own SKU on **any** chart is ordered, else one size up if their one-size-up SKU on any chart is ordered; they're assigned to the first chart (input order) that covers them. Who is offered each chart (decided by Aidan, 2026-12-10): a chart labeled "Women's" is offered to women only; men's, unisex and unlabeled charts are offered to everyone (women often wear men's cuts; men rarely wear women's). Someone fits if any chart offered to them fits; outside every offered chart, the reason is the one those charts share, else "outside both charts". `loose somewhere` comes from the chart they're assigned to. The order is listed by chart, then size, then length. Facts: `smallest_size` / `largest_size` name each chart's end size ("Men's S / Women's XS"); length facts use the charts that list lengths. The result adds `charts: [{label, name}]` and `chart` joins both names with " + ".

Result JSON shape: see `data/fixtures/crews/expected/*.json`. Other statuses: `rejected` (with `reason_code`, `reason`, `problems`) and `invalid_input` (with `errors`).

## 6. Explanation (LLM step)

- Input: the `facts` dictionary (names and values) and the result's structure. No raw population data.
- Output: 3–4 plain sentences for a buyer, written with **placeholders only**: `{covered_people} of {headcount} people`, `{covered_pct_women}`. Cover: what to order, how many it covers and how many of those get one size up (try-on), how women and men compare, and the biggest reason people are left out. The LLM does **not** write a next step.
- **Fill and check (code):** reject the draft if it contains any digit outside a placeholder or any placeholder not in `facts`. Otherwise fill the values in. The LLM never types a number, so it can't attach a number to the wrong group.
- **Next step (code):** chosen by code and appended as the summary's last sentence, the same sentence the Next step box shows. Two candidates, compared on expected people: asking the supplier about the biggest outside-the-chart reason (people in that reason, e.g. "ask the supplier whether a length below 5'3" exists"), or adding the one extra SKU that newly covers the most people. A candidate under 1.0 person is ignored; the larger one is shown; a tie goes to the supplier question; if neither reaches 1.0 there is no next step and no box. The template explanation uses the same sentence.
- If the draft fails the check, the call errors, or it takes longer than ~10 s: show the order anyway with a **template explanation** built from the same facts.
- **Empty order** (nothing is ordered): there's nothing to explain, so skip the LLM call and always use the template.

## 7. Agent workflow

A fixed, visible pipeline with routing, checks and one bounded retry:

```
parse_chart (LLM) → normalize → validate_chart (code)
     ├─ reject (garment / unclear / unsupported / implausible) → stop with message
     ├─ repairable (incl. no table found) → repair_parse (LLM, once) → normalize → validate → still failing: "couldn't read"
     └─ ok → simulate_crew → size_people → choose_order → summarize + facts (code)
            → explain (LLM, placeholders) → fill_and_check (code) ─fail/timeout→ template
              (empty order: skip explain, template)
```

Each stage's status and output is recorded in `stages[]` and returned with the result, so the "How this was worked out" panel can show the decisions (which route was taken and why).

## 8. What the UI must show with every result

- The order table (SKU, quantity), units ordered.
- **Headline:** covered expected count and %, with the split beside it, never hidden: "about **11** in their exact size + **8** one size up (plan a try-on)". Women vs men.
- "Not checked: sleeve" beside the headline when there are unrecognized measurements.
- Who's left out: not ordered (with the add-next alternatives) and outside the chart (by reason, with a women vs men bar for each reason).
- Confidence notes (§5.6), including "Uses measured dimensions only" when no predicted dims were used.
- The model validation card from `data/model_metrics.json`: chest MAE 2.54 cm, R² 0.90, held-out on Army data.

## 9. Demo cases (expected results from the reference engine)

| Case | Input | Expected |
|---|---|---|
| **Expected (live demo)** | 35 people, 60% women, ages 22–55, max 5 SKUs, Carhartt men's coverall text | Order: L·Short 6, L·Regular 3, XL·Short 3, 2XL·Regular 4, 3XL·Short 3 (19 units). Covers ~19.3 of 35 (55%): **11.4 exact + 8.0 one size up**; women 54%, men 57%. Outside the chart: ~9.8, mostly **7.2 shorter than the shortest length (5'3")**, of whom 6.9 are women; 40% of women vs 10% of men are outside the chart. Uses measured dimensions only |
| **Second example (ML visible)** | Same crew, Carhartt women's coverall text | Order: M 2, L 4, XL 8, 2XL 8 (22 units). Covers ~22.4 of 35 (64%), all exact. Outside: 10.1 larger than the largest size, 2.5 smaller than the smallest. **Uses predicted chest** |
| **Red team 1** | Same crew, laid-flat garment chart (`test_garment_flat_synthetic.txt`) | Rejected (`garment_chart`); asks for the wearer's body-size chart |
| Red team 2 | Same crew, glove chart (hand circumference) | Rejected (`no_supported_dims`) |
| Red team 3 | Same crew, text with sizes named but no table (`test_no_table_synthetic.txt`) | Couldn't read (`no_table`, after one repair retry); no order |
| Other checks | See `data/fixtures/crews/*.json` (15 cases) | Must match `expected/` |

**Closing line for the demo:** "Before ordering, ask the supplier for a shorter length option, because the chart's shortest length starts at 5'3"."

## 10. Out of scope

Prices and budgets, worker rosters or individual measurements, image/screenshot upload, accounts or saving, multiple charts in one run (including mixing men's and women's cuts), gloves/helmets/respirators/boots, harnesses. See `docs/backlog.md`.
