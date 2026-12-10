import metrics from "@/data/model_metrics.json";

type Target = { mae_cm: number; r2: number };

/** Model validation card (spec §8): held-out results on Army data, from data/model_metrics.json. */
export function ValidationCard() {
  const targets = metrics.targets as Record<string, Target>;
  const rows = (["chest", "thigh", "inseam"] as const).filter((t) => targets[t]);
  return (
    <div className="rounded-md border bg-background p-4">
      <p className="text-sm font-medium">How accurate is the predicted chest?</p>
      <p className="mt-1 text-xs text-muted-foreground">
        NHANES doesn&apos;t measure chest, thigh or inseam, so a ridge regression trained on U.S. Army body data (ANSUR II)
        predicts them from height, weight, waist, hip, sex and age. Checked on Army people held out of training:
      </p>
      <table className="mt-3 w-full max-w-xs text-sm">
        <thead>
          <tr className="text-left text-xs text-muted-foreground">
            <th scope="col" className="pb-1 font-medium">
              Measurement
            </th>
            <th scope="col" className="pb-1 text-right font-medium">
              Typical error
            </th>
            <th scope="col" className="pb-1 text-right font-medium">
              R²
            </th>
          </tr>
        </thead>
        <tbody className="tabular-nums">
          {rows.map((t) => (
            <tr key={t}>
              <td className="py-0.5 capitalize">{t}</td>
              <td className="py-0.5 text-right">{targets[t].mae_cm.toFixed(2)} cm</td>
              <td className="py-0.5 text-right">{targets[t].r2.toFixed(2)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-2 text-xs text-muted-foreground">Typical error = mean absolute error on the held-out set.</p>
    </div>
  );
}
