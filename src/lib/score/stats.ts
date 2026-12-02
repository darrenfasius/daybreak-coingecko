/**
 * Robust statistics used by the Surprise Score.
 * See docs/SCORING.md for the full rationale.
 */

export function median(xs: readonly number[]): number {
  if (xs.length === 0) return NaN;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export function mean(xs: readonly number[]): number {
  if (xs.length === 0) return NaN;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

/** Median absolute deviation (unscaled). */
export function mad(xs: readonly number[]): number {
  const m = median(xs);
  return median(xs.map((x) => Math.abs(x - m)));
}

/** 1.4826 makes MAD a consistent estimator of the standard deviation for normal data. */
export const MAD_SCALE = 1.4826;
/** sqrt(pi/2): mean absolute deviation to standard deviation, for normal data. */
const MEAN_AD_SCALE = 1.2533;

/**
 * Robust z-score of `x` against `baseline`:
 *   z = (x - median) / (1.4826 * MAD)
 * If MAD is zero (more than half the baseline is identical, e.g. many quiet hours),
 * falls back to the mean absolute deviation, then to a small fraction of |median|,
 * so a flat baseline never yields an infinite score.
 * `minSpread` is a noise floor in the same units as x: a move smaller than normal
 * market noise can't become a many-sigma event just because the baseline was unusually calm.
 */
export function robustZ(x: number, baseline: readonly number[], minSpread = 0): number {
  if (baseline.length === 0 || !Number.isFinite(x)) return NaN;
  const m = median(baseline);
  let spread = MAD_SCALE * mad(baseline);
  if (!(spread > 0)) spread = MEAN_AD_SCALE * mean(baseline.map((b) => Math.abs(b - m)));
  if (!(spread > 0)) spread = Math.max(Math.abs(m) * 0.1, 1e-9);
  spread = Math.max(spread, minSpread);
  return (x - m) / spread;
}

export function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

/** Fraction of `xs` strictly below `x`, in [0, 1]. */
export function percentileRank(x: number, xs: readonly number[]): number {
  if (xs.length === 0) return NaN;
  let below = 0;
  let equal = 0;
  for (const v of xs) {
    if (v < x) below++;
    else if (v === x) equal++;
  }
  return (below + 0.5 * equal) / xs.length;
}

/**
 * Inverse standard normal CDF (Acklam's rational approximation, |error| < 1.2e-9).
 * Turns a percentile into "how many sigmas" so cohort ranks can be combined.
 */
export function probit(p: number): number {
  if (!(p > 0 && p < 1)) return p <= 0 ? -Infinity : Infinity;
  const a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239];
  const b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572];
  const c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783];
  const d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416];
  const lo = 0.02425;
  if (p < lo) {
    const q = Math.sqrt(-2 * Math.log(p));
    return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1);
  }
  if (p > 1 - lo) return -probit(1 - p);
  const q = p - 0.5;
  const r = q * q;
  return ((((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q) / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

/**
 * Maps a non-negative combined surprise S (in robust-sigma units) to a 0–100 score:
 *   score = 100 * (1 - exp(-S / 3))
 * S=1 → 28, S=2 → 49, S=3 → 63, S=4 → 74, S=6 → 86, S=9 → 95.
 */
export function surpriseToScore(s: number): number {
  if (!(s > 0)) return 0;
  return Math.round(100 * (1 - Math.exp(-s / 3)));
}
