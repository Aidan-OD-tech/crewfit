import { readFileSync } from "node:fs";
import path from "node:path";
import type { Population } from "./types";

/** Parse bridged_adults.csv into numeric columns. Blank cells become NaN. */
export function parsePopulationCsv(text: string): Population {
  const lines = text.split(/\r?\n/).filter((l) => l.length > 0);
  const header = lines[0].split(",");
  const n = lines.length - 1;
  const columns: Record<string, Float64Array> = {};
  for (const h of header) columns[h] = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const cells = lines[i + 1].split(",");
    for (let j = 0; j < header.length; j++) {
      const cell = cells[j];
      columns[header[j]][i] = cell === undefined || cell === "" ? NaN : Number(cell);
    }
  }
  return { n, columns };
}

let cached: Population | null = null;

export function populationPath(): string {
  return path.join(process.cwd(), "data", "bridged_adults.csv");
}

/** Load once per server instance and cache (docs/architecture.md, performance notes). */
export function loadPopulation(file = populationPath()): Population {
  if (!cached) cached = parsePopulationCsv(readFileSync(file, "utf8"));
  return cached;
}
