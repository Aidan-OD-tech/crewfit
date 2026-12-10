# Design

## Visual direction (proposal)

**Calm, practical, trustworthy, like a well-made procurement tool, not a consumer app.** A safety manager should feel it's precise and honest about its limits.

- **Base:** warm off-white background, white cards, slate/charcoal text. Lots of whitespace, clear hierarchy.
- **One accent:** a soft terracotta, used only for the primary button. Key numbers are charcoal. Red is for errors only. Avoid neon hi-vis yellow as a fill; it's hard to read.
- **Status colors:** covered = one calm green (solid for exact, a lighter tint for one size up), left out / outside the chart = one muted amber, rejected/error = muted red. Who's left out, the next step and error cards are white with a thin colored left border, not filled. Chips and pills use a soft fill with no outline. Never rely on color alone; pair with icons and words.
- **Type:** one sans-serif family (Inter or system UI). Tabular numbers for all tables and stats. Headline numbers large; supporting text small and gray.
- **Shapes:** soft 8–12 px radius, thin borders, minimal shadows.
- **Data visuals:** simple horizontal bars (exact / one size up / not ordered / outside chart), split women vs men. No pie charts.
- **Accessibility:** WCAG AA contrast, keyboard-friendly, labels on every input, visible focus states.

All of this is set in `styles/tokens.css` (CSS variables mapped into Tailwind/shadcn). **Changing the look should only require editing the tokens file.** Components never hard-code colors or font sizes.

Token names to define: `--color-bg`, `--color-surface`, `--color-text`, `--color-muted`, `--color-border`, `--color-accent`, `--color-accent-contrast`, `--color-covered`, `--color-covered-up`, `--color-warning`, `--color-error`, `--font-sans`, `--radius`, spacing scale.

## Layout

Single page, two columns on desktop (inputs left ~40%, results right ~60%); stacked on mobile.

**Header:** "CrewFit" + one-line promise: *"Turn a vendor's size chart into an order that fits your crew, and see who it leaves out."*

### Left: inputs (sticky on desktop)
1. **Your crew:** headcount (5–500), % women (slider + number), age range (two numbers, 18–65), max SKUs (stepper 1–10, helper: "a SKU is one size in one length"). Whole numbers only.
2. **Size chart:** large textarea, placeholder "Paste the vendor's body-size chart (copied from their website)". Helper: "Use the chart for the wearer's body measurements, not the garment's." Buttons: **Try an example** (Carhartt men's coverall + demo crew), **Try the women's chart** (Carhartt women's coverall, same crew), **Try men's + women's** (both Carhartt charts in one mixed order), **Try a safety vest** (CornerStone hi-vis vest, body chest only, same crew), **Try a laid-flat chart** (the garment red-team case), and **Clear**. Under the textarea, **+ Add a second chart (e.g. the women's cut)** opens a second, optional textarea for a mixed order; **Remove** closes it.
3. **Primary button:** "Build my order". Disabled until the inputs are valid; inline validation messages.

### Right: results
- **Empty state (before running):** short explainer with 3 steps (describe crew → paste chart → get an order) and an illustration-free sample of what the output looks like.
- **Running:** one honest loading state: the step list *Reading chart → Checking chart → Simulating crew → Sizing everyone → Choosing the order → Writing summary* with a single "working…" indicator (no fake per-step timing). When the response arrives, the list fills in from `stages[]` with a check or an x per step. Never a blank spinner alone.
- **Result, top to bottom:**
  1. **Headline + summary.** "This order fits about **19 of 35** people: **11** in their exact size and **8** one size up (plan a try-on)." Both numbers are always visible, never behind a toggle or footnote. If any measurements were not checked: "Not checked: inseam" right under the headline. Then the women and men bars. The headline, bars and order table share one card so they fit on the first screen. The explanation (3–4 sentences plus the next step, when there is one) sits at the bottom of that card under a collapsed **Read the full summary**.
  2. **Suggested order** table: SKU · quantity, in size order, with units total. Rows whose people include one-size-up wearers get a small "includes one size up" tag.
  3. **Who's left out** (white card, thin amber left border; the clear next section):
     - *Fits the chart, but their size isn't in this order:* count + alternatives as chips: "Add **M · Short**: +3 in their exact size". Note: "Each is one extra SKU (raise the limit to add it)."
     - *No size on this chart fits:* count by reason (e.g. "7 shorter than the shortest length, 5'3""), each reason with its own women vs men bar and the counts written out ("6.9 women, 0.3 men").
     - **Next step** closes this section: whichever helps more expected people, asking the supplier about the biggest outside-the-chart reason (e.g. shorter lengths) or adding the one extra SKU that newly covers the most. Anything under 1 person is ignored; a tie goes to the supplier question; if neither reaches 1 person the box is not shown. White, thin green left border.
  4. *(Next step now lives inside Who's left out.)*
  5. **How confident is this?** (collapsible): "Uses measured dimensions only" or "Uses predicted chest (from the Army-trained model)", % of crew outside the Army data's range, "not checked" measurements, simulated-crew note, and the model validation card (chest MAE 2.54 cm, R² 0.90).
  6. **How this was worked out** (collapsible): the `stages[]` trace with each decision (e.g. "Checked chart: body chart, 2 supported measurements, inseam not checked"; "Wrote summary: template used because…"), and the parsed chart table so a visitor can see what the LLM read.

## States

| State | What the user sees |
|---|---|
| Empty | Explainer + the example buttons |
| Invalid input | Inline message on the field (e.g. "At least 5 people"); button disabled |
| Running | Step list with one "working…" indicator |
| Rejected: garment chart | Clear card: "This looks like a garment chart (measured laid flat), not a body-size chart. Sizing people with it would be wrong. Paste the chart for the wearer's body measurements." Shows what was detected |
| Rejected: implausible values | "The chest values (20–26 in) aren't plausible body measurements. This may be a garment chart or a misread table." |
| Rejected: unsupported measurements | "This chart sizes by hand circumference. CrewFit can't estimate hand measurements from the data it uses, so it won't guess." |
| Couldn't read chart | "Couldn't find a size table in that text," plus what was wrong and tips |
| No order | Chart is valid but fits under 1 expected person: "This chart fits almost no one in this crew," then the left-out layer |
| Partial support | Result shown with "Not checked: inseam" under the headline |
| Summary fell back | Result shown normally; small note in "How this was worked out" that the template summary was used |
| API / network error | Friendly error + retry button; inputs preserved |

## Interactions and feel

- Fast and responsive. One request, one response; the stage trace explains what happened.
- Numbers are never decorative: every number has a label and a unit.
- Plain language: "people," "sizes," "one size up," "shorter than the shortest length." Avoid jargon like "extrapolated" or "NHANES" in main text; keep that in the confidence panel.
