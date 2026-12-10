import { EXHAUSTIVE_LIMIT, UP_CREDIT } from "./constants";
import { cmpStr, comb, npSum, pyRound } from "./numeric";
import type { OrderMethod, SimulatedCrew, SizedPeople } from "./types";

type Score = [number, number];

/** Python tuple comparison a > b. */
function greater(a: Score, b: Score): boolean {
  return a[0] > b[0] || (a[0] === b[0] && a[1] > b[1]);
}

export interface OrderChoice {
  chosen: string[];
  nextBest: { sku: string; gainCovered: number; gainExact: number }[];
  /** SKU each person is assigned to ("" if not covered) */
  assigned: string[];
  exact: Uint8Array;
  up: Uint8Array;
  method: OrderMethod;
}

/**
 * Spec §5.3. Each person who fits the chart accepts their own SKU or one size up (same length).
 * Objective: exact share + UP_CREDIT × one-size-up share, scores rounded to 12 decimals.
 * Ties: more exact share, then the first combination in sorted SKU order. Exhaustive when
 * C(candidates, k) ≤ limit, else greedy with the same objective and tie rules.
 */
export function chooseOrder(
  people: SimulatedCrew,
  sized: SizedPeople | SizedPeople[],
  maxSkus: number,
  exhaustiveLimit = EXHAUSTIVE_LIMIT,
  /** score this exact set of SKUs instead of searching (the buyer edited the order); unknown SKUs are ignored */
  fixed?: string[],
): OrderChoice {
  // several tables = a mixed order (one per chart, SKUs already prefixed with the chart label):
  // a person is exact if their own SKU on ANY chart is ordered, else one size up on any chart
  const tables = Array.isArray(sized) ? sized : [sized];
  const n = people.n;
  const w = people.crewW;
  const candSet = new Set<string>();
  for (const t of tables) {
    for (let i = 0; i < n; i++) {
      if (!t.fitsChart[i]) continue;
      candSet.add(t.sku[i]);
      if (t.skuUp[i] !== "") candSet.add(t.skuUp[i]);
    }
  }
  const cands = [...candSet].sort(cmpStr);
  const idx = new Map(cands.map((c, j) => [c, j]));
  const ownIdxs = tables.map((t) =>
    Int32Array.from({ length: n }, (_, i) => (t.fitsChart[i] ? idx.get(t.sku[i])! : -1)),
  );
  const upIdxs = tables.map((t) =>
    Int32Array.from({ length: n }, (_, i) => (t.fitsChart[i] && t.skuUp[i] !== "" ? idx.get(t.skuUp[i])! : -1)),
  );
  const T = tables.length;
  /** 1 = exact, 2 = one size up, 0 = not covered; `which` gets the table index that covers them */
  function coverOf(i: number, which?: { t: number }): number {
    for (let t = 0; t < T; t++) {
      const o = ownIdxs[t][i];
      if (o >= 0 && flags[o]) {
        if (which) which.t = t;
        return 1;
      }
    }
    for (let t = 0; t < T; t++) {
      const u = upIdxs[t][i];
      if (u >= 0 && flags[u]) {
        if (which) which.t = t;
        return 2;
      }
    }
    return 0;
  }

  const bufE = new Float64Array(n);
  const bufU = new Float64Array(n);
  const flags = new Uint8Array(cands.length);

  /** (exact share, one-size-up share) for a set of candidate indices; numpy summation order. */
  function parts(combo: number[]): [number, number] {
    flags.fill(0);
    for (const j of combo) flags[j] = 1;
    let ne = 0;
    let nu = 0;
    for (let i = 0; i < n; i++) {
      const c = coverOf(i);
      if (c === 1) bufE[ne++] = w[i];
      else if (c === 2) bufU[nu++] = w[i];
    }
    return [npSum(bufE, ne), npSum(bufU, nu)];
  }

  function score(combo: number[]): Score {
    const [e, u] = parts(combo);
    return [pyRound(e + UP_CREDIT * u, 12), pyRound(e, 12)];
  }

  const k = Math.min(maxSkus, cands.length);
  const method: OrderMethod = comb(cands.length, k) <= exhaustiveLimit ? "exhaustive" : "greedy";
  let best: number[] = [];
  if (fixed) {
    best = [...new Set(fixed)].filter((sku) => idx.has(sku)).map((sku) => idx.get(sku)!);
  } else if (method === "exhaustive") {
    // combinations in lexicographic order; keep the first maximum (sorted order wins ties)
    const c = Array.from({ length: k }, (_, j) => j);
    let bestScore: Score | null = null;
    for (;;) {
      const s = score(c);
      if (bestScore === null || greater(s, bestScore)) {
        bestScore = s;
        best = [...c];
      }
      let j = k - 1;
      while (j >= 0 && c[j] === cands.length - k + j) j--;
      if (j < 0) break;
      c[j]++;
      for (let m = j + 1; m < k; m++) c[m] = c[m - 1] + 1;
    }
  } else {
    for (let step = 0; step < k; step++) {
      let pick = -1;
      let pickScore: Score | null = null;
      for (let j = 0; j < cands.length; j++) {
        if (best.includes(j)) continue;
        const s = score([...best, j]);
        if (pickScore === null || greater(s, pickScore)) {
          pickScore = s;
          pick = j;
        }
      }
      best.push(pick);
    }
  }
  const chosenIdx = [...best].sort((a, b) => a - b); // cands are sorted, so index order = name order
  const chosen = chosenIdx.map((j) => cands[j]);

  flags.fill(0);
  for (const j of chosenIdx) flags[j] = 1;
  const exact = new Uint8Array(n);
  const up = new Uint8Array(n);
  const assigned = new Array<string>(n).fill("");
  const which = { t: 0 };
  for (let i = 0; i < n; i++) {
    const c = coverOf(i, which);
    if (c === 1) {
      exact[i] = 1;
      assigned[i] = tables[which.t].sku[i];
    } else if (c === 2) {
      up[i] = 1;
      assigned[i] = tables[which.t].skuUp[i];
    }
  }

  // each add-next suggestion is an individual alternative: what adding ONE more SKU would do
  const [baseE, baseU] = parts(chosenIdx);
  const baseS = score(chosenIdx);
  const adds: { s: Score; sku: string; gainCovered: number; gainExact: number }[] = [];
  for (let j = 0; j < cands.length; j++) {
    if (chosenIdx.includes(j)) continue;
    const s = score([...chosenIdx, j]);
    if (s[0] > baseS[0]) {
      const [e, u] = parts([...chosenIdx, j]);
      adds.push({ s, sku: cands[j], gainCovered: e + u - (baseE + baseU), gainExact: e - baseE });
    }
  }
  adds.sort((a, b) => b.s[0] - a.s[0] || b.s[1] - a.s[1] || cmpStr(a.sku, b.sku));
  const nextBest = adds.slice(0, 3).map(({ sku, gainCovered, gainExact }) => ({ sku, gainCovered, gainExact }));

  return { chosen, nextBest, assigned, exact, up, method };
}
