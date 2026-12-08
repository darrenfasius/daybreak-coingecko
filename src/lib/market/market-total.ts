import { valueAt, type Series } from "./series";

export const MAX_GAP_PTS = 1;
const CHART_FRESH_MS = 3 * 3_600_000;
const DAY_MS = 24 * 3_600_000;
const TOLERANCE_MS = 90 * 60_000;

export interface TopCoin {
  marketCap: number | null;
  change24hPct: number | null;
}

export interface MarketTotal {
  source: "global" | "chart";
  total: number;
  at: number;
  change24hPct: number | null;
  checkPct: number | null;
}

export function topCoinsChange(coins: readonly TopCoin[]): number | null {
  let now = 0;
  let then = 0;
  for (const c of coins) {
    if (c.marketCap === null || c.change24hPct === null || !Number.isFinite(c.marketCap) || !Number.isFinite(c.change24hPct) || c.marketCap <= 0) continue;
    now += c.marketCap;
    then += c.marketCap / (1 + c.change24hPct / 100);
  }
  return then > 0 ? (now / then - 1) * 100 : null;
}

export function pickMarketTotal(input: { global: { total: number; change24hPct: number; at: number }; day: Series; top: readonly TopCoin[] }): MarketTotal | null {
  const { global, day } = input;
  const checkPct = topCoinsChange(input.top);
  const agrees = (pct: number) => checkPct === null || Math.abs(pct - checkPct) <= MAX_GAP_PTS;
  if (agrees(global.change24hPct)) return { source: "global", total: global.total, at: global.at, change24hPct: global.change24hPct, checkPct };

  const latest = day[day.length - 1];
  if (!latest || global.at - latest[0] > CHART_FRESH_MS) return null;
  const before = valueAt(day, latest[0] - DAY_MS, TOLERANCE_MS);
  if (before === undefined || before <= 0) return { source: "chart", total: latest[1], at: latest[0], change24hPct: null, checkPct };
  const chartPct = (latest[1] / before - 1) * 100;
  return { source: "chart", total: latest[1], at: latest[0], change24hPct: agrees(chartPct) ? chartPct : null, checkPct };
}
