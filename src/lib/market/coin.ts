import { formatPct } from "../format";
import type { Period } from "./series";

/**
 * Plain-language takeaways for a coin page, from numbers already fetched.
 * Each line is only produced when its data exists, so nothing is guessed.
 */

export interface CoinFacts {
  symbol: string;
  change24hPct: number | null;
  athChangePct: number | null;
  /** Holder count change over 7 and 30 days, in %. */
  holders7dPct: number | null;
  holders30dPct: number | null;
  /** Share of supply held by the top 10 wallets, 0..1. */
  top10Share: number | null;
  circulating: number | null;
  maxSupply: number | null;
  totalSupply: number | null;
  /** Coin and Bitcoin % change over the same period. */
  vsBtc: Partial<Record<Period, { coin: number; btc: number }>>;
}

export interface Takeaway {
  topic: "price" | "holders" | "concentration" | "supply" | "relative";
  text: string;
  tone: "up" | "down" | "neutral";
}

const tone = (x: number, flat = 0.05): Takeaway["tone"] => (Math.abs(x) < flat ? "neutral" : x > 0 ? "up" : "down");

/** Fraction of the maximum (or, failing that, total) supply already circulating. */
export function circulatingShare(f: Pick<CoinFacts, "circulating" | "maxSupply" | "totalSupply">): number | null {
  const cap = f.maxSupply && f.maxSupply > 0 ? f.maxSupply : f.totalSupply && f.totalSupply > 0 ? f.totalSupply : null;
  if (!cap || !f.circulating || f.circulating <= 0) return null;
  return Math.min(1, f.circulating / cap);
}

/** Plain-language grade for the share of supply held by the 10 largest wallets (0..1). */
export function concentrationRead(top10Share: number): string {
  const pct = Math.round(top10Share * 100);
  return pct >= 60 ? "very concentrated" : pct >= 35 ? "fairly concentrated" : pct >= 20 ? "moderately concentrated" : "widely spread";
}

export function coinTakeaways(f: CoinFacts): Takeaway[] {
  const out: Takeaway[] = [];
  const s = f.symbol;

  if (f.change24hPct !== null) {
    const ath = f.athChangePct !== null && f.athChangePct < -1 ? ` and ${formatPct(Math.abs(f.athChangePct), { signed: false, digits: 0 })} below its all-time high` : f.athChangePct !== null ? " and near its all-time high" : "";
    const move = Math.abs(f.change24hPct) < 0.05 ? "flat today" : `${f.change24hPct > 0 ? "up" : "down"} ${formatPct(Math.abs(f.change24hPct), { signed: false })} today`;
    out.push({ topic: "price", text: `${s} is ${move}${ath}.`, tone: tone(f.change24hPct) });
  }

  if (f.holders7dPct !== null) {
    const wk = f.holders7dPct;
    const mo = f.holders30dPct;
    const verb = Math.abs(wk) < 0.05 ? "held steady" : wk > 0 ? "grew" : "fell";
    const amount = Math.abs(wk) < 0.05 ? "" : ` ${formatPct(Math.abs(wk), { signed: false, digits: 2 })}`;
    const month = mo === null ? "" : ` (${formatPct(mo, { digits: 1 })} over 30 days)`;
    out.push({ topic: "holders", text: `The number of wallets holding ${s} ${verb}${amount} this week${month}.`, tone: tone(wk) });
  }

  if (f.top10Share !== null) {
    const pct = Math.round(f.top10Share * 100);
    const read = concentrationRead(f.top10Share);
    out.push({ topic: "concentration", text: `The 10 largest wallets hold ${pct}% of the supply: ownership is ${read}.`, tone: pct >= 60 ? "down" : "neutral" });
  }

  const circ = circulatingShare(f);
  if (circ !== null && circ < 0.999) {
    const inUse = Math.round(circ * 100);
    out.push({
      topic: "supply",
      text: `${inUse}% of all ${s} is already in circulation; the other ${100 - inUse}% can still be released over time.`,
      tone: circ < 0.5 ? "down" : "neutral",
    });
  }

  const period: Period | undefined = f.vsBtc["1W"] ? "1W" : f.vsBtc["1M"] ? "1M" : undefined;
  if (period) {
    const { coin, btc } = f.vsBtc[period]!;
    out.push({ topic: "relative", text: compareToBtc(s, coin, btc, period), tone: tone(coin - btc, 0.5) });
  }
  return out;
}

const WHEN: Record<Period, string> = { "1D": "today", "1W": "this week", "1M": "over the past 30 days" };

/**
 * How a coin did next to Bitcoin, in words anyone can follow, with both numbers:
 * "SOL fell less than Bitcoin this week (-3.6% vs -5.7%)."
 */
export function compareToBtc(symbol: string, coin: number, btc: number, period: Period): string {
  const when = WHEN[period];
  const nums = ` (${formatPct(coin)} vs ${formatPct(btc)})`;
  if (Math.abs(coin - btc) < 0.5) return `${symbol} moved about the same as Bitcoin ${when}${nums}.`;
  if (coin >= 0 && btc < 0) return `${symbol} rose while Bitcoin fell ${when}${nums}.`;
  if (coin < 0 && btc >= 0) return `${symbol} fell while Bitcoin rose ${when}${nums}.`;
  if (coin >= 0) return `${symbol} rose ${coin > btc ? "more" : "less"} than Bitcoin ${when}${nums}.`;
  return `${symbol} fell ${coin < btc ? "more" : "less"} than Bitcoin ${when}${nums}.`;
}

/** Share of supply held by the given holders (their reported percentages). */
export function topShare(holders: readonly { percentage: number }[]): number | null {
  const valid = holders.filter((h) => Number.isFinite(h.percentage));
  if (valid.length === 0) return null;
  return Math.min(1, valid.reduce((s, h) => s + h.percentage, 0) / 100);
}
