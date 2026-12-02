import { describe, expect, it } from "vitest";
import { cn } from "@/lib/utils";

// Phase 0 smoke test: the runner works and the "@/" alias resolves.
// Engine fixture tests arrive in Phase 1 (tests/engine.test.ts).
describe("test setup", () => {
  it("resolves the @/ alias", () => {
    expect(cn("a", "b")).toBe("a b");
  });
});
