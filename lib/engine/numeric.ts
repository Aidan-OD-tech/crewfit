/**
 * Numeric helpers that reproduce Python / numpy / pandas behavior exactly, so the
 * TypeScript engine matches scripts/reference_engine.py (CLAUDE.md rule 5).
 */

/**
 * Python's built-in round(x, nd): rounds the float's exact decimal value, ties to even.
 * (Math.round rounds ties up and toFixed rounds exact ties away from zero.)
 */
export function pyRound(x: number, nd = 0): number {
  if (!Number.isFinite(x) || x === 0) return x;
  const neg = x < 0;
  // toFixed(100) prints the exact decimal expansion of the double for the magnitudes we use.
  const exact = Math.abs(x).toFixed(100);
  const [intPart, frac] = exact.split(".");
  const kept = intPart + frac.slice(0, nd);
  const first = frac.charCodeAt(nd) - 48;
  const restNonZero = /[1-9]/.test(frac.slice(nd + 1));
  const lastKept = kept.charCodeAt(kept.length - 1) - 48;
  const up = first > 5 || (first === 5 && (restNonZero || lastKept % 2 === 1));
  let digits = up ? incrementDigits(kept) : kept;
  if (nd > 0) {
    digits = digits.padStart(nd + 1, "0");
    digits = digits.slice(0, digits.length - nd) + "." + digits.slice(digits.length - nd);
  }
  const v = parseFloat(digits);
  return neg ? -v : v;
}

function incrementDigits(s: string): string {
  const d = s.split("");
  let i = d.length - 1;
  while (i >= 0) {
    if (d[i] === "9") {
      d[i] = "0";
      i--;
    } else {
      d[i] = String.fromCharCode(d[i].charCodeAt(0) + 1);
      return d.join("");
    }
  }
  return "1" + d.join("");
}

const PW_BLOCKSIZE = 128;

function pairwiseSum(a: ArrayLike<number>, start: number, n: number): number {
  if (n < 8) {
    let res = 0;
    for (let i = 0; i < n; i++) res += a[start + i];
    return res;
  }
  if (n <= PW_BLOCKSIZE) {
    const r = [0, 0, 0, 0, 0, 0, 0, 0];
    for (let j = 0; j < 8; j++) r[j] = a[start + j];
    let i = 8;
    for (; i < n - (n % 8); i += 8) {
      for (let j = 0; j < 8; j++) r[j] += a[start + i + j];
    }
    // numpy: ((r0 + r1) + (r2 + r3)) + ((r4 + r5) + (r6 + r7))
    const left = (r[0] + r[1]) + (r[2] + r[3]);
    const right = (r[4] + r[5]) + (r[6] + r[7]);
    let res = left + right;
    for (; i < n; i++) res += a[start + i];
    return res;
  }
  let n2 = Math.floor(n / 2);
  n2 -= n2 % 8;
  return pairwiseSum(a, start, n2) + pairwiseSum(a, start + n2, n - n2);
}

/**
 * numpy's arr.sum() for a 1-D float64 array: the first element seeds the reduction and
 * the rest is added with numpy's pairwise summation.
 */
export function npSum(a: ArrayLike<number>, length = a.length): number {
  if (length === 0) return 0;
  return a[0] + pairwiseSum(a, 1, length - 1);
}

/** numpy sum of `values` where `mask` is true (same as values[mask].sum()). */
export function maskedSum(values: Float64Array, mask: ArrayLike<boolean | number>, buf?: Float64Array): number {
  const out = buf ?? new Float64Array(values.length);
  let n = 0;
  for (let i = 0; i < values.length; i++) if (mask[i]) out[n++] = values[i];
  return npSum(out, n);
}

/** pandas groupby(...).sum(): Kahan-compensated, rows in order. */
export class KahanSum {
  sum = 0;
  private comp = 0;
  add(v: number) {
    const y = v - this.comp;
    const t = this.sum + y;
    this.comp = t - this.sum - y;
    this.sum = t;
  }
}

/** Python's default string ordering (by code point). */
export function cmpStr(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

/** Python's f"{x:g}" for ordinary magnitudes. */
export function formatG(x: number): string {
  return String(Number(x.toPrecision(6)));
}

/** Python's repr() of a list of strings, e.g. ['inseam', 'sleeve']. */
export function pyListRepr(items: string[]): string {
  return "[" + items.map((s) => (s.includes("'") ? `"${s}"` : `'${s}'`)).join(", ") + "]";
}

/** math.comb(n, k). */
export function comb(n: number, k: number): number {
  if (k < 0 || k > n) return 0;
  k = Math.min(k, n - k);
  let r = 1;
  for (let i = 1; i <= k; i++) r = (r * (n - k + i)) / i;
  return Math.round(r);
}
