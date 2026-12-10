import { Disclosure } from "@/components/disclosure";
import { StageList } from "@/components/pipeline-steps";
import type { NormalizedChart } from "@/lib/engine/types";
import type { Stage } from "@/lib/pipeline";
import { dimLabel, height } from "@/lib/ui/format";

const unit = (d: string) => (d === "weight" ? "lb" : "in");

/** What the parser read, after unit conversion: sizes × measurements, plus length options. */
export function ParsedChart({
  chart,
  otherLabel = "Listed but not checked",
}: {
  chart: NormalizedChart;
  otherLabel?: string;
}) {
  const dims = Object.entries(chart.dims);
  const lengths = Object.entries(chart.lengths_height_in ?? {});
  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm">
        <span className="font-medium">{chart.name || "Untitled chart"}</span>
        <span className="text-muted-foreground"> · {chart.measure} measurements · shown in inches</span>
      </p>
      {chart.sizes.length > 0 && dims.length > 0 && (
        <div className="overflow-x-auto">
          <table className="text-sm tabular-nums">
            <thead>
              <tr className="border-b text-left text-xs text-muted-foreground">
                <th scope="col" className="py-1.5 pr-4 font-medium">
                  Size
                </th>
                {dims.map(([d]) => (
                  <th key={d} scope="col" className="py-1.5 pr-4 font-medium whitespace-nowrap">
                    {dimLabel(d)} ({unit(d)})
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {chart.sizes.map((s, i) => (
                <tr key={s} className="border-b last:border-0">
                  <th scope="row" className="py-1.5 pr-4 text-left font-medium">
                    {s}
                  </th>
                  {dims.map(([d, ranges]) => (
                    <td key={d} className="py-1.5 pr-4 whitespace-nowrap">
                      {!ranges[i]
                        ? "—"
                        : ranges[i][0] === ranges[i][1]
                          ? ranges[i][0]
                          : `${ranges[i][0]}–${ranges[i][1]}`}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {lengths.length > 0 && (
        <p className="text-sm">
          <span className="font-medium">Lengths by height: </span>
          {lengths.map(([name, [lo, hi]]) => `${name} ${height(lo)}–${height(hi)}`).join(" · ")}
        </p>
      )}
      {chart.unrecognized.length > 0 && (
        <p className="text-sm">
          <span className="font-medium">{otherLabel}: </span>
          {chart.unrecognized.join(", ")}
        </p>
      )}
      {chart.rules && chart.rules.length > 0 && (
        <p className="text-sm">
          <span className="font-medium">Chart&apos;s fit rules: </span>
          {chart.rules.join("; ")}
        </p>
      )}
    </div>
  );
}

/** "How this was worked out": the stages[] trace and the parsed chart. */
export function WorkTrace({
  stages,
  chart,
  charts,
  explanationSource,
  title = "How this was worked out",
}: {
  /** the result page nests this inside its own "How this was worked out", so it passes a narrower title */
  title?: string;
  stages: Stage[];
  chart?: NormalizedChart;
  /** mixed order: every chart (takes the place of chart) */
  charts?: NormalizedChart[];
  explanationSource?: "llm" | "template";
}) {
  return (
    <Disclosure title={title} hint="Each step, and the chart as CrewFit read it">
      <div className="flex flex-col gap-6">
        {explanationSource && (
          <p className="text-sm text-muted-foreground">
            {explanationSource === "llm"
              ? "The summary was drafted by the language model with placeholders only; code checked it and filled in every number from the engine."
              : "The summary uses CrewFit's built-in template (the model's draft wasn't used; see the last steps). Every number still comes from the engine."}
          </p>
        )}
        <StageList stages={stages} />
        {(charts ?? (chart ? [chart] : [])).map((c, k, all) => (
          <div key={k} className="flex flex-col gap-2 border-t pt-4">
            <p className="text-sm font-semibold">
              {all.length > 1 ? `Chart ${k + 1} as CrewFit read it` : "The chart as CrewFit read it"}
            </p>
            <ParsedChart chart={c} />
          </div>
        ))}
      </div>
    </Disclosure>
  );
}
