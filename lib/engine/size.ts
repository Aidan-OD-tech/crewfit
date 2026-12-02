import { IN, LB_PER_KG, NO_LENGTH } from "./constants";
import { usedDims } from "./chart";
import type { NormalizedChart, Range, SimulatedCrew, SizedPeople } from "./types";

/** numpy.searchsorted(sorted, x, side="left"): first index whose value >= x (NaN goes last). */
function searchLeft(sorted: number[], x: number): number {
  if (Number.isNaN(x)) return sorted.length;
  let i = 0;
  while (i < sorted.length && sorted[i] < x) i++;
  return i;
}

/**
 * -1 = below the chart, ranges.length = above the chart, else the size index.
 * Between two sizes → the larger size ("between sizes, buy the larger").
 */
function dimIndex(x: number, ranges: Range[], uppers: number[]): number {
  return x < ranges[0][0] ? -1 : searchLeft(uppers, x);
}

function personValue(people: SimulatedCrew, d: string, i: number): number {
  if (d === "weight") return people.columns.weight[i] * LB_PER_KG;
  return people.columns[d][i] / IN;
}

/** Spec §5.2: each simulated person's exact SKU, one-size-up SKU, or why no SKU fits. */
export function sizePeople(people: SimulatedCrew, chart: NormalizedChart): SizedPeople {
  const sizes = chart.sizes;
  const k = sizes.length;
  const used = usedDims(chart).map(([d, r]) => ({ d, r, uppers: r.map(([, hi]) => hi) }));
  const lengths = chart.lengths_height_in;
  const names = lengths ? Object.keys(lengths) : [];
  const lenUppers = names.map((n) => lengths![n][1]);
  const lenLo = names.length ? Math.min(...names.map((n) => lengths![n][0])) : 0;
  const lenHi = names.length ? Math.max(...names.map((n) => lengths![n][1])) : 0;

  const out: SizedPeople = {
    fitsChart: new Uint8Array(people.n),
    looseSomewhere: new Uint8Array(people.n),
    reason: new Array(people.n),
    sku: new Array(people.n),
    skuUp: new Array(people.n),
  };

  for (let i = 0; i < people.n; i++) {
    let maxC = -Infinity;
    let minC = Infinity;
    let below = false;
    let above = false;
    for (const { d, r, uppers } of used) {
      const p = dimIndex(personValue(people, d, i), r, uppers);
      if (p === -1) below = true;
      if (p === k) above = true;
      const pc = Math.min(Math.max(p, 0), k - 1);
      maxC = Math.max(maxC, pc);
      minC = Math.min(minC, pc);
    }
    const sizeIdx = maxC; // size to the largest part of the body
    const spread = maxC - minC;

    let reason = "";
    if (below) reason = "smaller than the smallest size";
    if (above) reason = "larger than the largest size";

    let length = NO_LENGTH;
    if (names.length) {
      const h = people.columns.stature[i] / IN;
      const li = Math.min(Math.max(searchLeft(lenUppers, h), 0), names.length - 1);
      length = names[li];
      if (reason === "" && h < lenLo) reason = "shorter than the shortest length";
      if (reason === "" && h > lenHi) reason = "taller than the tallest length";
    }

    const fits = reason === "";
    const suffix = length === NO_LENGTH ? "" : ` · ${length}`;
    out.reason[i] = reason;
    out.fitsChart[i] = fits ? 1 : 0;
    out.looseSomewhere[i] = fits && spread >= 2 ? 1 : 0;
    out.sku[i] = fits ? sizes[sizeIdx] + suffix : "";
    out.skuUp[i] = fits && sizeIdx + 1 < k ? sizes[sizeIdx + 1] + suffix : "";
  }
  return out;
}
