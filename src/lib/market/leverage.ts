/**
 * Reading leverage from open interest (OI) and price, using the standard futures interpretation:
 *
 *   price ↑, OI ↑  → new leveraged longs are opening (traders betting on more upside)
 *   price ↑, OI ↓  → shorts are closing / being squeezed
 *   price ↓, OI ↑  → new shorts are opening (traders betting on more downside)
 *   price ↓, OI ↓  → longs are closing / being liquidated (forced selling)
 *
 * CoinGecko doesn't publish liquidation data, so Daybreak never claims "liquidations".
 * The large-OI-drop-plus-falling-price case is labelled as a forced-selling *signal*.
 *
 * Funding rate (per funding interval, usually 8h, in %): positive = longs pay shorts
 * (crowded long), negative = shorts pay longs (crowded short).
 * Units: CoinGecko's docs don't state them. Its BTC value (~0.0075) matches Binance's
 * typical ~0.0075% funding, whereas as a fraction it would be an implausible 0.75%,
 * so the field is treated as a percentage.
 */

export type LeverageState = "new_longs" | "short_squeeze" | "new_shorts" | "long_flush" | "quiet";

export interface LeverageReading {
  state: LeverageState;
  headline: string;
  detail: string;
}

/** Moves smaller than these are treated as noise. */
const PRICE_EPS = 0.75; // %
const OI_EPS = 2; // %
const FLUSH_OI = 7; // % drop in OI that counts as a forced-selling signal

export function readLeverage(priceChangePct: number, oiChangePct: number): LeverageReading {
  const p = Math.abs(priceChangePct) < PRICE_EPS ? 0 : Math.sign(priceChangePct);
  const o = Math.abs(oiChangePct) < OI_EPS ? 0 : Math.sign(oiChangePct);
  const pct = (x: number) => `${Math.abs(x).toFixed(1)}%`;

  if (p < 0 && o < 0) {
    const strong = -oiChangePct >= FLUSH_OI;
    return {
      state: "long_flush",
      headline: strong ? "Forced selling: leveraged longs are being flushed out" : "Leveraged longs are closing",
      detail: `Open interest fell ${pct(oiChangePct)} while price fell ${pct(priceChangePct)}. Bets on price going up are being closed${strong ? ", often by liquidation" : ""}.`,
    };
  }
  if (p > 0 && o > 0)
    return {
      state: "new_longs",
      headline: "Traders are adding leveraged bets on more upside",
      detail: `Open interest rose ${pct(oiChangePct)} as price rose ${pct(priceChangePct)}. New long positions are opening.`,
    };
  if (p > 0 && o < 0)
    return {
      state: "short_squeeze",
      headline: "Shorts are closing as price rises",
      detail: `Open interest fell ${pct(oiChangePct)} while price rose ${pct(priceChangePct)}. Bets against the price are being closed.`,
    };
  if (p < 0 && o > 0)
    return {
      state: "new_shorts",
      headline: "Traders are adding bets on more downside",
      detail: `Open interest rose ${pct(oiChangePct)} as price fell ${pct(priceChangePct)}. New short positions are opening.`,
    };
  return {
    state: "quiet",
    headline: "Leverage is steady",
    detail: `Open interest ${oiChangePct >= 0 ? "up" : "down"} ${pct(oiChangePct)}, price ${priceChangePct >= 0 ? "up" : "down"} ${pct(priceChangePct)}. No strong positioning shift.`,
  };
}

/** Funding rate (% per 8h) in plain words. */
export function readFunding(ratePct: number): string {
  if (!Number.isFinite(ratePct)) return "";
  if (ratePct > 0.03) return "Longs are crowded and paying a high premium";
  if (ratePct > 0.005) return "Longs pay shorts, a mild bullish lean";
  if (ratePct < -0.01) return "Shorts are crowded and paying longs";
  if (ratePct < -0.002) return "Shorts pay longs, a mild bearish lean";
  return "Balanced between longs and shorts";
}

export interface OiAsset {
  id: string;
  symbol: string;
  openInterest: number;
  oiChange24hPct: number;
  priceChange24hPct: number;
  fundingRate: number;
}

/** OI-weighted totals across assets. OI change is reconstructed from each asset's own change. */
export function aggregateOi(assets: OiAsset[]) {
  const valid = assets.filter((a) => a.openInterest > 0 && Number.isFinite(a.oiChange24hPct));
  const total = valid.reduce((s, a) => s + a.openInterest, 0);
  const totalYesterday = valid.reduce((s, a) => s + a.openInterest / (1 + a.oiChange24hPct / 100), 0);
  const weightedFunding = total > 0 ? valid.reduce((s, a) => s + (Number.isFinite(a.fundingRate) ? a.fundingRate * a.openInterest : 0), 0) / total : NaN;
  return {
    total,
    change24hPct: totalYesterday > 0 ? (total / totalYesterday - 1) * 100 : NaN,
    change24hAbs: total - totalYesterday,
    weightedFunding,
  };
}

/** Two-to-three word tag for each state, for tables and badges. */
export const STATE_TAG: Record<LeverageState, string> = {
  new_longs: "Betting up",
  short_squeeze: "Shorts giving up",
  new_shorts: "Betting down",
  long_flush: "Longs giving up",
  quiet: "Steady",
};

/** Whether a state is good for price (bullish), bad (bearish) or neither. */
export const STATE_TONE: Record<LeverageState, "up" | "down" | "neutral"> = {
  new_longs: "up",
  short_squeeze: "up",
  new_shorts: "down",
  long_flush: "down",
  quiet: "neutral",
};

/** Counts coins per state, most common first, for the summary bar. */
export function tallyStates(states: LeverageState[]): { state: LeverageState; count: number }[] {
  const counts = new Map<LeverageState, number>();
  for (const s of states) counts.set(s, (counts.get(s) ?? 0) + 1);
  return [...counts.entries()].map(([state, count]) => ({ state, count })).sort((a, b) => b.count - a.count);
}
