/** CrewFit engine: pure TypeScript, no React or network code (spec §4–5). */
export { buildSummary, runEngine, summarize } from "./run";
export { simulateCrew } from "./simulate";
export { sizePeople } from "./size";
export { chooseOrder, type OrderChoice } from "./order";
export { oneSizeUpBySku } from "./order-lines";
export { normalizeChart, validateChart } from "./chart";
export { validateCrew } from "./crew";
export { loadPopulation, parsePopulationCsv } from "./population";
export { buildFacts, feetInches } from "./facts";
export * from "./types";
