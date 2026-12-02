/** CrewFit engine: pure TypeScript, no React or network code (spec §4–5). */
export { runEngine, summarize } from "./run";
export { normalizeChart, validateChart } from "./chart";
export { validateCrew } from "./crew";
export { loadPopulation, parsePopulationCsv } from "./population";
export { buildFacts, feetInches } from "./facts";
export * from "./types";
