import { Disclosure } from "@/components/disclosure";
import { ValidationCard } from "@/components/validation-card";
import type { OkResult } from "@/lib/engine/types";
import { dimLabel } from "@/lib/ui/format";

/** "How confident is this?" (spec §5.6 and §8). */
export function ConfidenceCard({ r, dims }: { r: OkResult; dims: string[] }) {
  const c = r.confidence;
  const predicted = c.predicted_dims_used.map((d) => dimLabel(d).toLowerCase());
  return (
    <Disclosure
      title="How confident is this?"
      hint={c.measured_dims_only ? "Uses measured dimensions only" : `Uses predicted ${predicted.join(" and ")}`}
    >
      <ul className="flex list-disc flex-col gap-2 pl-5 text-sm">
        <li>
          {c.measured_dims_only ? (
            <>
              <strong>Uses measured dimensions only</strong> ({dims.map((d) => dimLabel(d).toLowerCase()).join(", ")}),
              taken from U.S. civilian body data (NHANES 2021–23).
            </>
          ) : (
            <>
              <strong>Uses predicted {predicted.join(" and ")}</strong> (from the Army-trained model below); the other
              measurements are measured in U.S. civilian body data (NHANES 2021–23).
            </>
          )}
        </li>
        <li>
          <span className="tabular-nums">{c.pct_crew_outside_army_range}%</span> of the simulated crew is outside the
          Army data&apos;s body or age range, so their predicted measurements are less certain
          {c.measured_dims_only ? " (this chart doesn't use them)" : ""}.
        </li>
        {c.not_checked.length > 0 && (
          <li>
            <strong>Not checked:</strong> {c.not_checked.join(", ")}. The chart lists them, but CrewFit can&apos;t
            estimate them, so the order ignores them.
          </li>
        )}
        <li>
          {c.note} The crew is built from <span className="tabular-nums">{c.simulated_people.toLocaleString()}</span>{" "}
          U.S. adults in your age range, reweighted to your share of women. Counts are expected values, so they have
          decimals.
        </li>
        <li>
          {c.order_method === "exhaustive"
            ? "Every possible combination of SKUs within your limit was compared."
            : "There were too many combinations to compare them all, so SKUs were added one at a time, best first."}
        </li>
      </ul>
      <div className="mt-4">
        <ValidationCard />
      </div>
    </Disclosure>
  );
}
