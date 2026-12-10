import { runPipeline } from "@/lib/pipeline";
import type { Crew } from "@/lib/engine/types";

// POST /api/plan (docs/architecture.md, API contract). One JSON response, no streaming.
// Parsing can take ~20 s with one repair retry; give the function room.
export const maxDuration = 60;

const MAX_CHART_CHARS = 20_000;
const CREW_KEYS = ["headcount", "pct_women", "age_min", "age_max", "max_skus"] as const;

export async function POST(req: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return Response.json({ status: "invalid_input", errors: ["the request body must be JSON"] }, { status: 400 });
  }
  const b = (body ?? {}) as {
    crew?: unknown;
    chart_text?: unknown;
    /** a mixed order: two chart texts (e.g. a men's and a women's cut) */
    chart_texts?: unknown;
    options?: { force_explain_failure?: unknown };
  };
  const errors: string[] = [];
  if (typeof b.crew !== "object" || b.crew === null) errors.push("crew is required");
  const texts: unknown[] = Array.isArray(b.chart_texts) ? b.chart_texts : [b.chart_text];
  if (texts.length < 1 || texts.length > 2) errors.push("send one or two charts");
  else if (texts.some((t) => typeof t !== "string")) errors.push("chart_text must be text");
  else if (texts.some((t) => (t as string).length > MAX_CHART_CHARS)) {
    errors.push(`chart_text is too long (max ${MAX_CHART_CHARS} characters)`);
  }
  if (errors.length) return Response.json({ status: "invalid_input", errors }, { status: 400 });

  // copy only the crew fields the spec defines; validateCrew checks their values
  const c = b.crew as Record<string, unknown>;
  const crew = Object.fromEntries(CREW_KEYS.map((k) => [k, c[k]])) as unknown as Crew;
  const res = await runPipeline(crew, texts.length > 1 ? (texts as string[]) : (texts[0] as string), {
    forceExplainFailure: b.options?.force_explain_failure === true,
  });
  const code = res.status === "invalid_input" ? 400 : res.status === "error" ? 502 : 200;
  return Response.json(res, { status: code });
}
