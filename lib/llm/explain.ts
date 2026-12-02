import { openaiCompleteJson, type CompleteJson } from "./client";

/**
 * The buyer-facing explanation (spec §6). The LLM writes with named placeholders only
 * ({covered_people}); code checks the draft and fills in the values from the engine's facts.
 * Any failure (bad draft, API error, timeout) falls back to a template built from the same facts.
 */

export type Facts = Record<string, string>;

export const EXPLAIN_TIMEOUT_MS = 10_000;

export const EXPLAIN_INSTRUCTIONS = `You write a short explanation of a workwear order for the person buying it for a crew.

You get a list of named facts (name = value). The values are shown only so you understand the situation.
Write with PLACEHOLDERS ONLY: refer to a fact as {name}, exactly as named, e.g. "{covered_people} of {headcount} people".
Never type a number, digit, percentage or quantity yourself, and never copy a value into the text. Only use names from the list.
Don't use curly braces for anything else.

Write 3 to 5 plain sentences, no lists or headings:
1. What to order ({order_skus}).
2. How many people it covers, and how many of those get their exact size vs one size up (they should try it on first).
3. How women and men compare, if those facts are given.
4. The biggest reason people are left out ({top_outside_reason}), if given.
5. One concrete next step, e.g. "Ask the supplier whether a length below {shortest_length_starts} exists", or adding {best_add_sku}.

Be honest and calm. Don't oversell the order or hide who it leaves out.`;

const SCHEMA = {
  type: "object",
  properties: { text: { type: "string" } },
  required: ["text"],
  additionalProperties: false,
} as const;

const PLACEHOLDER = /\{([a-z][a-z0-9_]*)\}/g;

export type FillResult = { ok: true; text: string } | { ok: false; problems: string[] };

/** Fill and check (spec §6): no digit outside a placeholder, no placeholder that isn't a fact. */
export function fillAndCheck(draft: string, facts: Facts): FillResult {
  const problems: string[] = [];
  if (!draft.trim()) problems.push("the draft is empty");
  if (draft.length > 1500) problems.push("the draft is too long");
  const unknown = [...draft.matchAll(PLACEHOLDER)].map((m) => m[1]).filter((name) => !(name in facts));
  if (unknown.length) problems.push(`unknown placeholders: ${[...new Set(unknown)].join(", ")}`);
  const rest = draft.replace(PLACEHOLDER, "");
  if (/\p{Nd}/u.test(rest)) problems.push("the draft has a number of its own");
  if (/[{}]/.test(rest)) problems.push("the draft has a malformed placeholder");
  if (problems.length) return { ok: false, problems };
  return { ok: true, text: draft.replace(PLACEHOLDER, (_, name: string) => facts[name]) };
}

/** Next step suggested by the template, keyed on the biggest reason people are left out. */
function nextStep(f: Facts): string | null {
  const reason = f.top_outside_reason;
  if (reason === "shorter than the shortest length" && f.shortest_length_starts) {
    return "Before ordering, ask the supplier whether a length below {shortest_length_starts} exists.";
  }
  if (reason === "taller than the tallest length" && f.tallest_length_ends) {
    return "Before ordering, ask the supplier whether a length above {tallest_length_ends} exists.";
  }
  if (reason === "larger than the largest size") {
    return "Before ordering, ask the supplier whether sizes above {largest_size} exist.";
  }
  if (reason === "smaller than the smallest size") {
    return "Before ordering, ask the supplier whether sizes below {smallest_size} exist.";
  }
  if (f.best_add_sku) return "If you can add one more SKU, {best_add_sku} helps most.";
  return null;
}

/** The fallback explanation, written with the same placeholders and filled by the same check. */
export function templateDraft(f: Facts): string {
  const s: string[] = [];
  if (f.order_skus === "nothing") {
    s.push("No size on this chart covers enough of the crew to order.");
  } else {
    s.push("Order {order_skus} ({units_ordered} units).");
    s.push(
      f.one_size_up_people === "0"
        ? "This covers about {covered_people} of {headcount} people ({covered_pct}), all in their exact size."
        : "This covers about {covered_people} of {headcount} people ({covered_pct}): {exact_people} in their exact size and {one_size_up_people} one size up, so plan a try-on for those.",
    );
  }
  if (f.covered_pct_women && f.covered_pct_men) {
    s.push(
      "It covers {covered_pct_women} of women and {covered_pct_men} of men; {outside_chart_pct_women} of women and {outside_chart_pct_men} of men fall outside the chart entirely.",
    );
  }
  if (f.top_outside_reason) {
    s.push("The biggest reason people are left out: about {top_outside_reason_people} are {top_outside_reason}.");
  }
  const step = nextStep(f);
  if (step) s.push(step);
  return s.join(" ");
}

export function templateExplanation(facts: Facts): string {
  const filled = fillAndCheck(templateDraft(facts), facts);
  if (!filled.ok) throw new Error(`template failed its own check: ${filled.problems.join("; ")}`);
  return filled.text;
}

export function buildExplainInput(facts: Facts): string {
  return "Facts:\n" + Object.entries(facts).map(([k, v]) => `- ${k} = ${v}`).join("\n");
}

class ExplainTimeout extends Error {}

/** One explanation call with a hard time budget. Returns the raw draft (placeholders unfilled). */
export async function draftExplanation(
  facts: Facts,
  opts: { complete?: CompleteJson; timeoutMs?: number } = {},
): Promise<string> {
  const complete = opts.complete ?? openaiCompleteJson;
  const timeoutMs = opts.timeoutMs ?? EXPLAIN_TIMEOUT_MS;
  const ctrl = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      ctrl.abort();
      reject(new ExplainTimeout(`timed out after ${Math.round(timeoutMs / 1000)} s`));
    }, timeoutMs);
  });
  try {
    const raw = await Promise.race([
      complete({
        instructions: EXPLAIN_INSTRUCTIONS,
        input: buildExplainInput(facts),
        schemaName: "explanation",
        schema: SCHEMA as unknown as Record<string, unknown>,
        signal: ctrl.signal,
      }),
      timeout,
    ]);
    const json = JSON.parse(raw) as { text?: unknown };
    if (typeof json.text !== "string") throw new Error("output had no text");
    return json.text;
  } finally {
    clearTimeout(timer);
  }
}
