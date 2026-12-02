import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import type { CompleteJson } from "@/lib/llm/client";
import { draftExplanation, fillAndCheck, templateDraft, templateExplanation } from "@/lib/llm/explain";

// Fill-and-check rules and the template fallback (spec §6). Offline.

const ROOT = path.resolve(__dirname, "..");
const expected = (name: string) =>
  JSON.parse(readFileSync(path.join(ROOT, "data/fixtures/crews/expected", `${name}.json`), "utf8"));
const DEMO = expected("01_demo_mixed_crew_mens_coverall");
const FACTS: Record<string, string> = DEMO.facts;

describe("fillAndCheck", () => {
  it("fills placeholders from the facts", () => {
    const r = fillAndCheck("About {covered_people} of {headcount} people ({covered_pct}).", FACTS);
    expect(r).toEqual({ ok: true, text: "About 19 of 35 people (55%)." });
  });

  it("rejects a digit typed by the model", () => {
    const r = fillAndCheck("About {covered_people} of 35 people.", FACTS);
    expect(r.ok).toBe(false);
  });

  it("rejects non-ASCII digits too", () => {
    expect(fillAndCheck("About ٣٥ people.", FACTS).ok).toBe(false);
  });

  it("rejects a placeholder that isn't a fact", () => {
    const r = fillAndCheck("About {covered_peoples} people.", FACTS);
    expect(r).toEqual({ ok: false, problems: ["unknown placeholders: covered_peoples"] });
  });

  it("rejects malformed braces and empty drafts", () => {
    expect(fillAndCheck("About {Covered People} people.", FACTS).ok).toBe(false);
    expect(fillAndCheck("About {covered_people people.", FACTS).ok).toBe(false);
    expect(fillAndCheck("   ", FACTS).ok).toBe(false);
  });

  it("doesn't count digits inside filled values", () => {
    const r = fillAndCheck("Order {order_skus}.", FACTS);
    expect(r.ok && r.text).toContain("6 × L · Short");
  });
});

describe("template", () => {
  it("writes the demo explanation from facts only", () => {
    expect(templateExplanation(DEMO)).toBe(
      "Order 6 × L · Short, 3 × L · Regular, 3 × XL · Short, 4 × 2XL · Regular, 3 × 3XL · Short (19 units). " +
        "This covers about 19 of 35 people (55%): 11 in their exact size and 8 one size up, so plan a try-on for those. " +
        "It covers 54% of women and 57% of men; 40% of women and 10% of men fall outside the chart entirely. " +
        "The biggest reason people are left out: about 7 are shorter than the shortest length. " +
        "Before ordering, ask the supplier whether a length below 5'3\" exists.",
    );
  });

  it("passes its own check for every fixture result", () => {
    const dir = path.join(ROOT, "data/fixtures/crews/expected");
    for (const f of readdirSync(dir)) {
      const r = JSON.parse(readFileSync(path.join(dir, f), "utf8"));
      if (r.status !== "ok") continue;
      expect(fillAndCheck(templateDraft(r), r.facts).ok, f).toBe(true);
      expect(() => templateExplanation(r), f).not.toThrow();
    }
  });

  it("says 'all in their exact size' when nobody is one size up", () => {
    expect(templateExplanation(expected("07_demo_mixed_crew_womens_coverall"))).toContain("all in their exact size");
  });

  it("omits the women vs men sentence for a single-sex crew", () => {
    expect(templateExplanation(expected("03_all_women_womens_coverall"))).not.toContain("of men");
  });
});

describe("draftExplanation", () => {
  it("returns the model's draft text", async () => {
    const complete: CompleteJson = async () => JSON.stringify({ text: "Order {order_skus}." });
    expect(await draftExplanation(FACTS, { complete })).toBe("Order {order_skus}.");
  });

  it("sends facts and aborts the call when it runs past the time budget", async () => {
    let signal: AbortSignal | undefined;
    let input = "";
    const complete: CompleteJson = (req) => {
      signal = req.signal;
      input = req.input;
      return new Promise(() => {});
    };
    await expect(draftExplanation(FACTS, { complete, timeoutMs: 20 })).rejects.toThrow(/timed out/);
    expect(signal?.aborted).toBe(true);
    expect(input).toContain("covered_people = 19");
  });

  it("throws on output without text", async () => {
    const complete: CompleteJson = async () => JSON.stringify({ nope: 1 });
    await expect(draftExplanation(FACTS, { complete })).rejects.toThrow();
  });
});
