import OpenAI from "openai";

/**
 * Server-only OpenAI access (CLAUDE.md rule 1). Import this module only from route handlers,
 * server actions or tests. The key and model come from the environment, never from code.
 */

/** One structured-output call: returns the model's JSON text. Injected in tests. */
export type CompleteJson = (req: {
  instructions: string;
  input: string;
  schemaName: string;
  schema: Record<string, unknown>;
  /** aborts the request (used for the explanation's ~10 s budget) */
  signal?: AbortSignal;
}) => Promise<string>;

export class LlmConfigError extends Error {}

let client: OpenAI | null = null;

export function getModel(): string {
  const model = process.env.OPENAI_MODEL;
  if (!model) throw new LlmConfigError("OPENAI_MODEL is not set (add it to .env.local)");
  return model;
}

function getClient(): OpenAI {
  if (!process.env.OPENAI_API_KEY) throw new LlmConfigError("OPENAI_API_KEY is not set (add it to .env.local)");
  if (!client) client = new OpenAI({ timeout: 60_000, maxRetries: 1 });
  return client;
}

export const openaiCompleteJson: CompleteJson = async ({ instructions, input, schemaName, schema, signal }) => {
  const res = await getClient().responses.create(
    {
      model: getModel(),
      instructions,
      input,
      text: { format: { type: "json_schema", name: schemaName, schema, strict: true } },
    },
    signal ? { signal, maxRetries: 0 } : undefined,
  );
  for (const item of res.output) {
    if (item.type !== "message") continue;
    for (const part of item.content) {
      if (part.type === "refusal") throw new Error(`The model refused: ${part.refusal}`);
    }
  }
  return res.output_text;
};
