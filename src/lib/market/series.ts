/**
 * Time-series helpers shared by every "compare vs yesterday / last week / last month" view.
 * A series is [timestampMs, value][] in ascending time order.
 */

export type Point = [t: number, v: number];
export type Series = Point[];

export type Period = "1D" | "1W" | "1M";
export const PERIODS: Period[] = ["1D", "1W", "1M"];
export const PERIOD_MS: Record<Period, number> = { "1D": 86_400_000, "1W": 7 * 86_400_000, "1M": 30 * 86_400_000 };
export const PERIOD_LABEL: Record<Period, string> = { "1D": "vs yesterday", "1W": "vs last week", "1M": "vs last month" };

/** Sorts ascending, drops non-finite values and duplicate timestamps (last wins). */
export function clean(points: readonly (readonly [number, number])[]): Series {
  const byT = new Map<number, number>();
  for (const [t, v] of points) if (Number.isFinite(t) && Number.isFinite(v)) byT.set(t, v);
  return [...byT.entries()].sort((a, b) => a[0] - b[0]);
}

/**
 * Value of the point closest to `t`, provided it is within `toleranceMs` of it.
 * Returns undefined when the series doesn't cover that time, so callers never
 * silently compare against the wrong day.
 */
export function valueAt(series: Series, t: number, toleranceMs: number): number | undefined {
  if (series.length === 0) return undefined;
  let lo = 0;
  let hi = series.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (series[mid][0] < t) lo = mid + 1;
    else hi = mid;
  }
  const candidates = [series[lo], series[lo - 1]].filter(Boolean) as Point[];
  const best = candidates.reduce((a, b) => (Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a));
  return Math.abs(best[0] - t) <= toleranceMs ? best[1] : undefined;
}

export function last(series: Series): Point | undefined {
  return series[series.length - 1];
}

/** Default tolerance: generous enough for daily data, tight enough not to cross into another day. */
export function toleranceFor(period: Period): number {
  return period === "1D" ? 3 * 3_600_000 : 18 * 3_600_000;
}

export interface Change {
  from: number;
  to: number;
  abs: number;
  pct: number;
}

/**
 * Change from `period` ago to the latest point. Undefined if history doesn't reach back that far.
 * `toleranceMs` defaults to toleranceFor(period); daily-only data (e.g. Fear & Greed) passes ~13h.
 */
export function changeOver(series: Series, period: Period, toleranceMs = toleranceFor(period)): Change | undefined {
  const end = last(series);
  if (!end) return undefined;
  const from = valueAt(series, end[0] - PERIOD_MS[period], toleranceMs);
  if (from === undefined) return undefined;
  return { from, to: end[1], abs: end[1] - from, pct: from !== 0 ? ((end[1] - from) / from) * 100 : NaN };
}

/**
 * The slice of the series for the last `period`, for charts. It starts at the same point
 * changeOver() compares against (the point nearest to `period` ago), so a chart indexed
 * to its first point ends exactly at the % change shown next to it.
 */
export function window(series: Series, period: Period, toleranceMs = toleranceFor(period)): Series {
  const end = last(series);
  if (!end) return [];
  const target = end[0] - PERIOD_MS[period];
  let start = -1;
  for (let i = 0; i < series.length; i++) {
    const d = Math.abs(series[i][0] - target);
    if (d <= toleranceMs && (start === -1 || d < Math.abs(series[start][0] - target))) start = i;
  }
  if (start === -1) return series.filter(([t]) => t >= target);
  return series.slice(start);
}

/** Rebases a series so its first point is 100 ("performance since the start"). */
export function indexTo100(series: Series): Series {
  const base = series[0]?.[1];
  if (!base) return [];
  return series.map(([t, v]) => [t, (v / base) * 100]);
}

/**
 * Sums several series onto the timestamps of `reference`, using each series' value
 * nearest to each reference time. A timestamp is kept only when every series has
 * a value there, so a sum never mixes a full basket with a partial one.
 */
export function sumAligned(reference: Series, all: Series[], toleranceMs: number): Series {
  const out: Series = [];
  for (const [t] of reference) {
    let sum = 0;
    let ok = true;
    for (const s of all) {
      const v = valueAt(s, t, toleranceMs);
      if (v === undefined) {
        ok = false;
        break;
      }
      sum += v;
    }
    if (ok) out.push([t, sum]);
  }
  return out;
}

/**
 * Whether a coin has continuous price history: at least `minCoverage` of the hourly
 * slots in the last `hours` have a data point. Thinly tracked coins (a few sparse
 * prints) produce absurd % changes, e.g. +200,000%, that aren't real market moves.
 */
export function hasContinuousHistory(points: readonly (readonly [number, number])[], now: number, hours = 48, minCoverage = 0.75): boolean {
  const start = now - hours * 3_600_000;
  const slots = new Set<number>();
  for (const [t] of points) if (t >= start && t <= now) slots.add(Math.floor((t - start) / 3_600_000));
  return slots.size >= Math.floor(hours * minCoverage);
}
