import type { Crew, NormalizedChart } from "@/lib/engine/types";
import { rescoreOrder } from "@/lib/rescore";

// POST /api/rescore: score an edited order on the charts CrewFit already read. Engine only, no LLM.
const CREW_KEYS = ["headcount", "pct_women", "age_min", "age_max", "max_skus"] as const;
const MAX_BODY_CHARS = 200_000;

export async function POST(req: Request): Promise<Response> {
  let body: unknown;
  try {
    const text = await req.text();
    if (text.length > MAX_BODY_CHARS) throw new Error("too long");
    body = JSON.parse(text);
  } catch {
    return Response.json({ status: "invalid_input", errors: ["the request body must be JSON"] }, { status: 400 });
  }
  const b = (body ?? {}) as { crew?: unknown; charts?: unknown; skus?: unknown };
  if (typeof b.crew !== "object" || b.crew === null || !Array.isArray(b.charts) || !Array.isArray(b.skus)) {
    return Response.json({ status: "invalid_input", errors: ["crew, charts and skus are required"] }, { status: 400 });
  }
  const c = b.crew as Record<string, unknown>;
  const crew = Object.fromEntries(CREW_KEYS.map((k) => [k, c[k]])) as unknown as Crew;
  const res = rescoreOrder(crew, b.charts as NormalizedChart[], b.skus as string[]);
  return Response.json(res, { status: res.status === "ok" ? 200 : 400 });
}
