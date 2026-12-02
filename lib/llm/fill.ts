/**
 * Pure text helpers for the explanation (spec §6): fill-and-check, the template fallback and
 * the next step (chosen here, in one place, for both the Next step box and the summary). No network code, so the browser can use them too.
 */

import type { OkResult } from "@/lib/engine/types";

export type Facts = Record<string, string>;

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

/** The parts of an engine result the template reads: the facts, plus the raw left-out counts. */
export type Explainable = Pick<OkResult, "facts" | "outside_order">;

/** A next step only counts if it would help at least this many people (expected). */
export const NEXT_STEP_MIN_PEOPLE = 1.0;

/** The question to ask the supplier about the biggest outside-the-chart reason, if there is one. */
function supplierQuestion(f: Facts): string | null {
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
  return null;
}

/**
 * Next step suggested by the template: whichever helps more people (expected), with nothing
 * suggested under NEXT_STEP_MIN_PEOPLE.
 * - Supplier question: the people in the biggest outside-the-chart reason.
 * - Extra SKU: the add-next SKU with the most newly covered people. The engine ranks add_next
 *   by score (exact fits + half credit for one size up), not by newly covered, so this isn't
 *   always the first one; ties go to the engine's order.
 * On a tie between the two, the supplier question wins.
 */
function nextStep({ facts, outside_order: o }: Explainable): { draft: string; facts: Facts } | null {
  const question = supplierQuestion(facts);
  const outsidePeople = question ? (o.outside_chart_by_reason[facts.top_outside_reason] ?? 0) : 0;
  const add = o.add_next.reduce<(typeof o.add_next)[number] | null>(
    (best, a) => (best === null || a.adds_covered_expected > best.adds_covered_expected ? a : best),
    null,
  );
  const addPeople = add ? add.adds_covered_expected : 0;

  if (question && outsidePeople >= NEXT_STEP_MIN_PEOPLE && outsidePeople >= addPeople) {
    return { draft: question, facts };
  }
  if (add && addPeople >= NEXT_STEP_MIN_PEOPLE) {
    return {
      draft: "If you can add one more SKU, {best_add_sku} helps most.",
      facts: { ...facts, best_add_sku: add.sku },
    };
  }
  return null;
}

/**
 * The fallback explanation without its next step, written with the same placeholders and
 * filled by the same check. The next step is appended by withNextStep.
 */
export function templateDraft(r: Explainable): string {
  const f = r.facts;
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
  return s.join(" ");
}

/** The next step, filled from the result. The one source for the "Next step" box and the summary's last sentence. */
export function nextStepText(r: Explainable): string | null {
  const step = nextStep(r);
  if (!step) return null;
  const filled = fillAndCheck(step.draft, step.facts);
  return filled.ok ? filled.text : null;
}

/**
 * Ends a filled summary (LLM-written or template) with the same sentence the Next step box
 * shows. Appends nothing when there is no next step.
 */
export function withNextStep(summary: string, r: Explainable): string {
  const step = nextStepText(r);
  return step ? `${summary.trimEnd()} ${step}` : summary;
}

export function templateExplanation(r: Explainable): string {
  const filled = fillAndCheck(templateDraft(r), r.facts);
  if (!filled.ok) throw new Error(`template failed its own check: ${filled.problems.join("; ")}`);
  return withNextStep(filled.text, r);
}
