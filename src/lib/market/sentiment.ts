import { clean, type Period, type Series } from "./series";

/** CoinGecko Fear & Greed: 0–100 with a sentiment label. */
export const FNG_BANDS = [
  { max: 24, key: "extreme_fear", label: "Extreme fear" },
  { max: 44, key: "fear", label: "Fear" },
  { max: 55, key: "neutral", label: "Neutral" },
  { max: 75, key: "greed", label: "Greed" },
  { max: 100, key: "extreme_greed", label: "Extreme greed" },
] as const;

export function fngLabel(value: number): string {
  return (FNG_BANDS.find((b) => value <= b.max) ?? FNG_BANDS[FNG_BANDS.length - 1]).label;
}

export interface FearGreed {
  value: number;
  label: string;
  history: Series;
  compare: Partial<Record<Period, { from: number; label: string; delta: number; date: string }>>;
  /** Plain-language reading of where sentiment is and where it came from. */
  summary: string;
}

const DAY = 86_400_000;
const DAYS_BACK: Record<Period, number> = { "1D": 1, "1W": 7, "1M": 30 };
const utcDate = (t: number) => new Date(t).toISOString().slice(0, 10);

/**
 * The index is published once per UTC day, so comparisons go by calendar date:
 * "yesterday" is the reading dated the previous UTC day, "last week" the one 7 dates back.
 * (Comparing to "the point nearest 24h ago" would pick today's own reading in the afternoon.)
 * `now` is the time of the live reading.
 */
export function buildFearGreed(points: [number, number, string][], current: { value: number } | undefined, now: number): FearGreed | null {
  const history = clean(points.map(([t, v]) => [t, v] as [number, number]));
  const value = current?.value ?? history[history.length - 1]?.[1];
  if (value === undefined) return null;
  const byDate = new Map(history.map(([t, v]) => [utcDate(t), v]));
  const today = Date.parse(utcDate(now));
  const compare: FearGreed["compare"] = {};
  for (const p of ["1D", "1W", "1M"] as Period[]) {
    const date = utcDate(today - DAYS_BACK[p] * DAY);
    const from = byDate.get(date);
    if (from !== undefined) compare[p] = { from, label: fngLabel(from), delta: value - from, date };
  }
  const label = fngLabel(value);
  const wk = compare["1W"];
  const summary = wk
    ? wk.label === label
      ? `${label} for a week now (${Math.round(wk.from)} a week ago).`
      : `${label}, moving from ${wk.label.toLowerCase()} a week ago (${Math.round(wk.from)}).`
    : `${label}.`;
  return { value, label, history, compare, summary };
}
