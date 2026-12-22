/** Normalization and scoring of raw Likert values, plus simple descriptive statistics. */

export type ScaleBounds = { min: number; max: number };
export type Condition = "baseline" | "fid";
export const CONDITIONS: Condition[] = ["baseline", "fid"];

/** Raw value to 1..k (for -3..+3 this adds 4). */
export const normalize = (raw: number, scale: ScaleBounds) => raw - scale.min + 1;

/** Normalized value, flipped for reverse-scored items (1 <-> 7). */
export function scoreValue(raw: number, scale: ScaleBounds, reverse: boolean) {
  const n = normalize(raw, scale);
  return reverse ? scale.max - scale.min + 2 - n : n;
}

export type Summary = { n: number; mean: number | null; sd: number | null };

/** Mean and sample standard deviation (n - 1). */
export function summarize(values: number[]): Summary {
  const n = values.length;
  if (!n) return { n, mean: null, sd: null };
  const mean = values.reduce((a, b) => a + b, 0) / n;
  const sd = n > 1 ? Math.sqrt(values.reduce((a, v) => a + (v - mean) ** 2, 0) / (n - 1)) : null;
  return { n, mean, sd };
}

/** Mean scored value per dimension. Items without a score (attention checks) are skipped. */
export function dimensionMeans(items: { dimension: string; scored: number | null }[]) {
  const byDimension = new Map<string, number[]>();
  for (const { dimension, scored } of items)
    if (scored !== null) byDimension.set(dimension, [...(byDimension.get(dimension) ?? []), scored]);
  return Object.fromEntries([...byDimension].map(([d, values]) => [d, summarize(values).mean!]));
}

/**
 * One row per dimension with a summary per condition. Each reading (one participant × one story)
 * contributes its dimension mean once.
 */
export function conditionTable(
  readings: { condition: Condition; means: Record<string, number> }[],
  dimensions: string[],
) {
  return dimensions.map((dimension) => {
    const per = (condition: Condition) =>
      summarize(
        readings
          .filter((r) => r.condition === condition && dimension in r.means)
          .map((r) => r.means[dimension]),
      );
    return { dimension, baseline: per("baseline"), fid: per("fid") };
  });
}
