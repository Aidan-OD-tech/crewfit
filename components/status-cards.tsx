import { AlertTriangle, Ban, FileQuestion, RotateCcw, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { ParsedChart, WorkTrace } from "@/components/work-trace";
import type { ChartProblem, NormalizedChart } from "@/lib/engine/types";
import type { Stage } from "@/lib/pipeline";

function Shell({ icon, title, children }: { icon: ReactNode; title: string; children: ReactNode }) {
  return (
    <section
      className="flex flex-col gap-4 rounded-lg border border-status-error/40 bg-status-error/5 p-5"
      role="alert"
      aria-live="polite"
    >
      <h2 className="flex items-center gap-2 text-lg font-semibold">
        {icon}
        {title}
      </h2>
      {children}
    </section>
  );
}

const TITLES: Record<string, string> = {
  garment_chart: "Wrong kind of chart: garment measurements",
  unclear_chart: "Couldn't tell what this chart measures",
  no_supported_dims: "CrewFit can't size by these measurements",
  implausible: "These aren't plausible body measurements",
  implausible_height: "These aren't plausible heights",
};

/** Rejected: the chart is the wrong kind. No order, and say why (engine's message). */
export function RejectedCard({
  code,
  reason,
  chart,
  stages,
}: {
  code: string;
  reason: string;
  chart?: NormalizedChart;
  stages: Stage[];
}) {
  return (
    <div className="flex flex-col gap-4">
      <Shell
        icon={<Ban className="size-5 text-status-error" aria-hidden />}
        title={TITLES[code] ?? "CrewFit can't use this chart"}
      >
        <p className="text-sm">{reason}</p>
        {code === "garment_chart" && (
          <p className="text-sm">Sizing people with a garment chart would be wrong, so there&apos;s no order.</p>
        )}
        {chart && (
          <div className="flex flex-col gap-2 rounded-md border bg-card p-4">
            <p className="text-sm font-semibold">What CrewFit detected</p>
            <ParsedChart chart={chart} otherLabel="Other columns" />
          </div>
        )}
      </Shell>
      <WorkTrace stages={stages} />
    </div>
  );
}

/** Couldn't read the chart, even after one repair attempt. */
export function UnreadableCard({ problems, stages }: { problems: ChartProblem[]; stages: Stage[] }) {
  return (
    <div className="flex flex-col gap-4">
      <Shell
        icon={<FileQuestion className="size-5 text-status-error" aria-hidden />}
        title="Couldn't find a size table in that text"
      >
        {problems.length > 0 && (
          <div className="flex flex-col gap-1">
            <p className="text-sm font-medium">What was wrong</p>
            <ul className="list-disc pl-5 text-sm">
              {problems.map((p, i) => (
                <li key={`${p.code}-${i}`}>{p.message}</li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-col gap-1">
          <p className="text-sm font-medium">Tips</p>
          <ul className="list-disc pl-5 text-sm">
            <li>Copy the whole table, including the header row with the measurement names.</li>
            <li>Use the chart for body measurements (chest, waist, hip, height), not garment measurements.</li>
            <li>One chart at a time: if the page has several, paste only the one you&apos;re ordering.</li>
          </ul>
        </div>
      </Shell>
      {stages.length > 0 && <WorkTrace stages={stages} />}
    </div>
  );
}

/** API or network failure. Inputs stay as they were. */
export function ErrorCard({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Shell icon={<WifiOff className="size-5 text-status-error" aria-hidden />} title="Something went wrong">
      <p className="text-sm">{message} Your inputs are still here.</p>
      <div>
        <Button type="button" onClick={onRetry}>
          <RotateCcw /> Try again
        </Button>
      </div>
    </Shell>
  );
}

/** Server-side input check failed (the form checks first, so this is rare). */
export function InvalidInputCard({ errors }: { errors: string[] }) {
  return (
    <Shell icon={<AlertTriangle className="size-5 text-status-error" aria-hidden />} title="Please check your inputs">
      <ul className="list-disc pl-5 text-sm">
        {errors.map((e) => (
          <li key={e}>{e}</li>
        ))}
      </ul>
    </Shell>
  );
}
