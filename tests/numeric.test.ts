import { describe, expect, it } from "vitest";
import { feetInches } from "@/lib/engine/facts";
import { comb, formatG, npSum, pyListRepr, pyRound } from "@/lib/engine/numeric";
import { roundToTotal } from "@/lib/engine/quantities";

// Expected values are what Python 3 / numpy print for the same inputs.
describe("pyRound matches Python's round()", () => {
  it.each([
    [2.5, 0, 2],
    [3.5, 0, 4],
    [-2.5, 0, -2],
    [0.5, 0, 0],
    [19.5, 0, 20],
    [0.125, 2, 0.12],
    [0.375, 2, 0.38],
    [2.675, 2, 2.67], // binary value is just below 2.675
    [1.15, 1, 1.1], // binary value is just below 1.15
    [0.25, 1, 0.2],
    [9.96, 1, 10],
    [99.95, 1, 100], // 99.95 is stored just above, so it rounds up
    [26.771653543307085, 2, 26.77],
    [0.1 + 0.2, 12, 0.3],
  ])("round(%s, %s) = %s", (x, nd, want) => {
    expect(pyRound(x, nd)).toBe(want);
  });
});

describe("numpy-compatible helpers", () => {
  it("npSum seeds with the first element then sums pairwise", () => {
    const a = Array.from({ length: 1000 }, (_, i) => 0.1 * ((i % 7) + 1));
    // pairwise and naive sums of these values differ in the last bits; both are close to the truth
    expect(npSum(a)).toBeCloseTo(a.reduce((s, x) => s + x, 0), 9);
    expect(npSum([])).toBe(0);
    expect(npSum([1, 2, 3])).toBe(6);
  });
  it("comb", () => {
    expect(comb(21, 5)).toBe(20349);
    expect(comb(5, 0)).toBe(1);
  });
  it("formatG and list repr", () => {
    expect(formatG(26)).toBe("26");
    expect(formatG(20.5)).toBe("20.5");
    expect(pyListRepr(["inseam", "sleeve"])).toBe("['inseam', 'sleeve']");
  });
});

describe("quantities and facts", () => {
  it("largest remainder; ties go to the earlier item", () => {
    expect(roundToTotal([1.5, 1.5, 1.0], 4)).toEqual([2, 1, 1]);
    expect(roundToTotal([0.4, 0.4, 0.2], 1)).toEqual([1, 0, 0]);
  });
  it("feet and inches", () => {
    expect(feetInches(63)).toBe("5'3\"");
    expect(feetInches(75)).toBe("6'3\"");
  });
});
