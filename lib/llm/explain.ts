import { openaiCompleteJson, type CompleteJson } from "./client";
import type { Facts } from "./fill";

export { fillAndCheck, nextStepText, templateDraft, templateExplanation, withNextStep } from "./fill";
export type { Facts, FillResult } from "./fill";

/**
 * The buyer-facing explanation (spec §6). The LLM writes with named placeholders only
 * ({covered_people}); code checks the draft and fills in the values from the engine's facts.
 * Any failure (bad draft, API error, timeout) falls back to a template built from the same facts.
 * The LLM does not write the next step: code appends it (withNextStep), so the summary and the
 * Next step box always say the same thing.
 */

export const EXPLAIN_TIMEOUT_MS = 10_000;

export const EXPLAIN_INSTRUCTIONS = `You write a short explanation of a workwear order for the person buying it for a crew.

You get a list of named facts (name = value). The values are shown only so you understand the situation.
Write with PLACEHOLDERS ONLY: refer to a fact as {name}, exactly as named, e.g. "{covered_people} of {headcount} people".
Never type a number, digit, percentage or quantity yourself, and never copy a value into the text. Only use names from the list.
Don't use curly braces for anything else.
Counts can be 1. When a verb or noun must agree with a count, use the *_phrase facts ("{one_size_up_people_phrase} need one size up"), or word it so it reads right for any count ("{one_size_up_people} one size up").

Write 3 to 4 plain sentences, no lists or headings:
1. What to order ({order_skus}).
2. How many people it covers, and how many of those get their exact size vs one size up (they should try it on first).
3. How women and men compare, if those facts are given.
4. The biggest reason people are left out ({top_outside_reason}), if given.

Do NOT write a next step, a recommendation or any advice about what to do (no "ask the supplier", no "add a SKU", no "consider"). The next step is chosen by code and added after your text. End after the last point above.

Be honest and calm. Don't oversell the order or hide who it leaves out.`;

const SCHEMA = {
  type: "object",
  properties: { text: { type: "string" } },
  required: ["text"],
  additionalProperties: false,
} as const;

export function buildExplainInput(facts: Facts): string {
  return (
    "Facts:\n" +
    Object.entries(facts)
      // the add-next facts only matter for the next step, which the model doesn't write
      .filter(([k]) => !k.startsWith("best_add_"))
      .map(([k, v]) => `- ${k} = ${v}`)
      .join("\n")
  );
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
