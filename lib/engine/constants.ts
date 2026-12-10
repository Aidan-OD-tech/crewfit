/** Engine constants. Same values as scripts/reference_engine.py. */

export const IN = 2.54;
export const LB_PER_KG = 2.20462;
export const SUPPORTED_DIMS = ["chest", "waist", "hip", "thigh", "inseam", "stature", "weight"] as const;
/** bridged from ANSUR; the rest are measured in NHANES */
export const PREDICTED_DIMS = new Set(["chest", "thigh", "inseam"]);
/** a one-size-up fit counts half as much as an exact fit */
export const UP_CREDIT = 0.5;
export const EXHAUSTIVE_LIMIT = 200_000;
export const MIN_HEADCOUNT = 5;
export const MAX_HEADCOUNT = 500;
/** plausible body ranges (inches): an upper bound outside these means a garment or misread chart */
export const PLAUSIBLE_IN: Record<string, [number, number]> = {
  // ceilings 90: the data's 99th percentile is ~59-61 in and its max 74-78, so big-and-tall charts pass
  chest: [28, 90],
  hip: [28, 90],
  waist: [22, 90],
  thigh: [14, 40],
  inseam: [20, 40],
};
export const SIMULATED_NOTE = "Crew is simulated from national data, not measured. Real crews vary.";
export const NO_LENGTH = "—";

export function isSupportedDim(d: string): boolean {
  return (SUPPORTED_DIMS as readonly string[]).includes(d);
}
