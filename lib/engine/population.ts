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

/**
 * Load once per server instance and cache (docs/architecture.md, performance notes).
 * The default path is spelled out literally so the bundler traces only this file into the
 * deployment, not the whole project.
 */
export function loadPopulation(file?: string): Population {
  if (!cached) {
    const text = file
      ? readFileSync(/* turbopackIgnore: true */ file, "utf8")
      : readFileSync(path.join(process.cwd(), "data", "bridged_adults.csv"), "utf8");
    cached = parsePopulationCsv(text);
  }
  return cached;
}
