import { Check, Circle, Loader2, Minus, X } from "lucide-react";
import type { Stage } from "@/lib/pipeline";
import { RUNNING_STEPS, STAGE_LABELS } from "@/lib/ui/format";

/** Running state: the steps, with one honest "working" indicator (no fake per-step timing). */
export function RunningSteps() {
  return (
    <div className="flex flex-col gap-4" role="status" aria-live="polite">
      <div className="flex items-center gap-2 text-sm font-medium">
        <Loader2 className="size-4 animate-spin text-muted-foreground" aria-hidden />
        Working… reading a chart usually takes 10 to 30 seconds.
      </div>
      <ol className="flex flex-col gap-2">
        {RUNNING_STEPS.map((s) => (
          <li key={s} className="flex items-center gap-2 text-sm text-muted-foreground">
            <Circle className="size-3" aria-hidden />
            {s}
          </li>
        ))}
      </ol>
    </div>
  );
}

const ICON = {
  done: { Icon: Check, cls: "text-status-covered", word: "done" },
  failed: { Icon: X, cls: "text-status-error", word: "failed" },
  skipped: { Icon: Minus, cls: "text-muted-foreground", word: "skipped" },
} as const;

/** The stages[] trace from the response: one line per stage, with a check, an x or a dash. */
export function StageList({ stages }: { stages: Stage[] }) {
  return (
    <ol className="flex flex-col gap-2.5">
      {stages.map((s, i) => {
        const { Icon, cls, word } = ICON[s.status];
        return (
          <li key={`${s.stage}-${i}`} className="flex gap-2 text-sm">
            <Icon className={`mt-0.5 size-4 shrink-0 ${cls}`} aria-label={word} />
            <div className="flex min-w-0 flex-col">
              <span className="font-medium">
                {STAGE_LABELS[s.stage] ?? s.stage}
                <span className="ml-2 text-xs font-normal text-muted-foreground tabular-nums">
                  {s.ms >= 1000 ? `${(s.ms / 1000).toFixed(1)} s` : `${s.ms} ms`}
                </span>
              </span>
              <span className="text-muted-foreground break-words">{s.detail}</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
