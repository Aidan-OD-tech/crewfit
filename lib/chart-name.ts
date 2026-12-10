/**
 * Display clean-up for a chart's name, used for the product name in the result header and the
 * copied order. The parser often takes the chart's title line as the name ("MEN'S COVERALLS SIZE
 * GUIDE"); this drops "size guide" / "size chart" wording and turns shouted words into title case
 * ("Men's Coveralls"). It never removes the cut (women's / men's / unisex), so chartLabel() reads
 * the same label from the cleaned name, and it changes no numbers.
 */

/** All-caps words that stay as they are (standards, size codes). */
const KEEP = new Set(["ANSI", "ISEA", "NFPA", "FR", "XS", "XL", "XXL", "XXXL", "US", "USA", "UK", "EU", "HRC", "CAT", "TEST", "ONLY"]);

/** "size guide", "sizing chart", "size & fit chart", "size charts" … */
const SIZE_WORDS = /\b(?:size|sizing)(?:\s*(?:&|and)\s*fit)?\s+(?:guide|chart)s?\b/gi;

function titleWord(word: string): string {
  const letters = word.replace(/[^A-Za-z]/g, "");
  // only shouted words: no lowercase letter, at least two letters, no digits
  if (letters.length < 2 || /[a-z]/.test(word) || /\d/.test(word) || KEEP.has(letters)) return word;
  return word
    .toLowerCase()
    .replace(/(^|[-/(])([a-z])/g, (_, pre: string, c: string) => pre + c.toUpperCase());
}

export function cleanChartName(name: string): string {
  const original = String(name ?? "").trim();
  const cleaned = original
    .replace(SIZE_WORDS, " ")
    .replace(/\(\s*\)/g, " ")
    .split(/\s+/)
    .filter(Boolean)
    .map(titleWord)
    .join(" ")
    .replace(/\s+([),.])/g, "$1")
    .replace(/\(\s+/g, "(")
    .replace(/^[\s\-–—:|·,]+|[\s\-–—:|·,]+$/g, "");
  return cleaned || original;
}
