export type LeverageState = "new_longs" | "short_squeeze" | "new_shorts" | "long_flush" | "quiet";

export interface LeverageReading {
  state: LeverageState;
  headline: string;
  detail: string;
}

const PRICE_EPS = 0.75;
const OI_EPS = 2;
const FLUSH_OI = 7;

export function readLeverage(priceChangePct: number, oiChangePct: number): LeverageReading {
  const p = Math.abs(priceChangePct) < PRICE_EPS ? 0 : Math.sign(priceChangePct);
  const o = Math.abs(oiChangePct) < OI_EPS ? 0 : Math.sign(oiChangePct);
  const pct = (x: number) => `${Math.abs(x).toFixed(1)}%`;
  const money = (x: number) => `The money in futures bets ${x >= 0 ? "rose" : "fell"} ${pct(x)}`;
  const price = (x: number) => `the price ${x >= 0 ? "rose" : "fell"} ${pct(x)}`;

  if (p < 0 && o < 0) {
    const strong = -oiChangePct >= FLUSH_OI;
    return {
      state: "long_flush",
      headline: strong ? "Forced selling: traders betting on a rise are being pushed out" : "Traders betting on a rise are closing their bets",
      detail: `${money(oiChangePct)} while ${price(priceChangePct)}. Bets on a rise are being closed${strong ? ", many of them forced shut as losses grew" : ""}.`,
    };
  }
  if (p > 0 && o > 0)
    return {
      state: "new_longs",
      headline: "Traders are adding bets on a further rise",
      detail: `${money(oiChangePct)} as ${price(priceChangePct)}. New bets on a rise are opening.`,
    };
  if (p > 0 && o < 0)
    return {
      state: "short_squeeze",
      headline: "Traders betting on a fall are closing as the price rises",
      detail: `${money(oiChangePct)} while ${price(priceChangePct)}. Bets on a fall are being closed.`,
    };
  if (p < 0 && o > 0)
    return {
      state: "new_shorts",
      headline: "Traders are adding bets on a further fall",
      detail: `${money(oiChangePct)} as ${price(priceChangePct)}. New bets on a fall are opening.`,
    };
  return {
    state: "quiet",
    headline: "Futures betting is steady",
    detail: `${money(oiChangePct)} and ${price(priceChangePct)}. No big shift in how traders are betting.`,
  };
}

export function readFunding(ratePct: number): string {
  if (!Number.isFinite(ratePct)) return "";
  if (ratePct > 0.03) return "Far more traders are betting on a rise, and paying a high fee to keep those bets open";
  if (ratePct > 0.005) return "Slightly more traders are betting on a rise";
  if (ratePct < -0.01) return "Far more traders are betting on a fall";
  if (ratePct < -0.002) return "Slightly more traders are betting on a fall";
  return "Bets on a rise and a fall are about balanced";
}

export interface OiAsset {
  id: string;
  symbol: string;
  openInterest: number;
  oiChange24hPct: number;
  priceChange24hPct: number;
  fundingRate: number;
}

export function aggregateOi(assets: OiAsset[]) {
  const valid = assets.filter((a) => a.openInterest > 0 && Number.isFinite(a.oiChange24hPct));
  const total = valid.reduce((s, a) => s + a.openInterest, 0);
  const totalYesterday = valid.reduce((s, a) => s + a.openInterest / (1 + a.oiChange24hPct / 100), 0);
  const funded = valid.filter((a) => Number.isFinite(a.fundingRate));
  const fundedOi = funded.reduce((s, a) => s + a.openInterest, 0);
  const weightedFunding = fundedOi > 0 ? funded.reduce((s, a) => s + a.fundingRate * a.openInterest, 0) / fundedOi : NaN;
  return {
    total,
    change24hPct: totalYesterday > 0 ? (total / totalYesterday - 1) * 100 : NaN,
    change24hAbs: total - totalYesterday,
    weightedFunding,
  };
}

export const STATE_TAG: Record<LeverageState, string> = {
  new_longs: "Bulls adding",
  short_squeeze: "Bears retreating",
  new_shorts: "Bears adding",
  long_flush: "Bulls retreating",
  quiet: "Steady",
};

export const STATE_TONE: Record<LeverageState, "up" | "down" | "neutral"> = {
  new_longs: "up",
  short_squeeze: "up",
  new_shorts: "down",
  long_flush: "down",
  quiet: "neutral",
};

export function tallyStates(states: LeverageState[]): { state: LeverageState; count: number }[] {
  const counts = new Map<LeverageState, number>();
  for (const s of states) counts.set(s, (counts.get(s) ?? 0) + 1);
  return [...counts.entries()].map(([state, count]) => ({ state, count })).sort((a, b) => b.count - a.count);
}
