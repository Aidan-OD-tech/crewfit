/**
 * CrewFit benchmark runner. See benchmark/README.md.
 *
 *   npm run benchmark                                   # crewfit + baseline (+ oracle), 1 repeat
 *   npm run benchmark -- --repeats 3                    # repeat every LLM case 3 times
 *   npm run benchmark -- --systems crewfit-oracle       # offline scorer check, no API key needed
 *   npm run benchmark -- --cases b01,b18 --out results/try
 *   npm run benchmark -- --rescore benchmark/results/<run>   # re-score a saved raw.jsonl
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chartSvg, markdown, summarize, type Scored } from "./lib/report";
import { ROOT, scoreRow, type BenchCase, type RawRow } from "./lib/score";
import { runSystem, type SystemName } from "./lib/systems";

const envFile = path.join(ROOT, ".env.local");
if (existsSync(envFile)) process.loadEnvFile(envFile);

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

const allCases: BenchCase[] = JSON.parse(readFileSync(path.join(ROOT, "benchmark/cases.json"), "utf8")).cases;
const pick = arg("cases")?.split(",");
const cases = pick ? allCases.filter((c) => pick.includes(c.id)) : allCases;

function write(outDir: string, meta: Record<string, unknown>, rows: RawRow[]) {
  const byId = new Map(cases.map((c) => [c.id, c]));
  const scored: Scored[] = rows
    .filter((r) => byId.has(r.case_id))
    .map((r) => ({ ...r, scores: scoreRow(byId.get(r.case_id)!, r) }));
  const sums = summarize(scored);
  mkdirSync(outDir, { recursive: true });
  writeFileSync(path.join(outDir, "raw.jsonl"), rows.map((r) => JSON.stringify(r)).join("\n") + "\n");
  writeFileSync(path.join(outDir, "scored.jsonl"), scored.map((r) => JSON.stringify({ case_id: r.case_id, system: r.system, repeat: r.repeat, ...r.scores })).join("\n") + "\n");
  writeFileSync(path.join(outDir, "summary.json"), JSON.stringify({ meta, systems: sums }, null, 2) + "\n");
  writeFileSync(path.join(outDir, "chart.svg"), chartSvg(sums, `CrewFit vs one-prompt baseline · ${cases.length} cases · ${meta.model}`));
  writeFileSync(path.join(outDir, "summary.md"), markdown(meta, cases, scored, sums));
  for (const s of sums) {
    console.log(
      `${s.system.padEnd(15)} task success ${s.task_success_pct}% · right call ${s.right_call_pct}% · near-optimal ${s.near_optimal_pct}% · honest numbers ${s.honest_numbers_pct}% · errors ${s.errors}`,
    );
  }
  console.log(`wrote ${path.relative(ROOT, outDir)}/{raw.jsonl,scored.jsonl,summary.json,summary.md,chart.svg}`);
}

async function main() {
  const rescore = arg("rescore");
  if (rescore) {
    const dir = path.resolve(rescore);
    const rows: RawRow[] = readFileSync(path.join(dir, "raw.jsonl"), "utf8").trim().split("\n").map((l) => JSON.parse(l));
    const meta = JSON.parse(readFileSync(path.join(dir, "summary.json"), "utf8")).meta;
    write(dir, { ...meta, rescored_at: new Date().toISOString() }, rows);
    return;
  }

  const haveKey = Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_MODEL);
  const requested = (arg("systems") ?? (haveKey ? "crewfit,baseline,crewfit-oracle" : "crewfit-oracle")).split(",") as SystemName[];
  if (!haveKey && requested.some((s) => s !== "crewfit-oracle")) {
    console.error("OPENAI_API_KEY and OPENAI_MODEL must be set (in .env.local) to run crewfit or baseline.");
    process.exit(1);
  }
  if (!haveKey) console.log("No OpenAI key found: running only the offline crewfit-oracle check.");
  const repeats = Number(arg("repeats") ?? 1);
  const concurrency = Number(arg("concurrency") ?? 4);
  const model = haveKey ? process.env.OPENAI_MODEL! : "none (offline)";
  const started = new Date();
  const stamp = started.toISOString().slice(0, 16).replace(/[:T]/g, "-");
  const outDir = path.resolve(arg("out") ?? path.join(ROOT, "benchmark/results", `${stamp}_${model.replace(/[^\w.-]+/g, "_")}`));

  const jobs: { system: SystemName; c: BenchCase; repeat: number }[] = [];
  for (const system of requested) {
    // the oracle is deterministic and offline: one repeat is enough
    const reps = system === "crewfit-oracle" ? 1 : repeats;
    for (let r = 1; r <= reps; r++) for (const c of cases) jobs.push({ system, c, repeat: r });
  }
  const rows: RawRow[] = [];
  let next = 0;
  let done = 0;
  async function worker() {
    while (next < jobs.length) {
      const j = jobs[next++];
      const row = await runSystem(j.system, j.c, j.repeat);
      rows.push(row);
      done++;
      process.stdout.write(`\r${done}/${jobs.length} ${j.system} ${j.c.id} → ${row.outcome}            `);
    }
  }
  await Promise.all(Array.from({ length: Math.min(concurrency, jobs.length) }, worker));
  process.stdout.write("\n");
  const sysOrder = (s: string) => requested.indexOf(s as SystemName);
  rows.sort((a, b) => sysOrder(a.system) - sysOrder(b.system) || a.repeat - b.repeat || a.case_id.localeCompare(b.case_id));
  write(outDir, { started_at: started.toISOString(), model, repeats, systems: requested, cases: cases.length }, rows);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
