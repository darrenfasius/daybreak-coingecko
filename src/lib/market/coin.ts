import { formatPct } from "../format";
import type { Period } from "./series";

export interface CoinFacts {
  symbol: string;
  change24hPct: number | null;
  athChangePct: number | null;
  holders7dPct: number | null;
  holders30dPct: number | null;
  top10Share: number | null;
  top10Shared?: SharedHolders | null;
  circulating: number | null;
  maxSupply: number | null;
  totalSupply: number | null;
  vsBtc: Partial<Record<Period, { coin: number; btc: number }>>;
}

export interface Takeaway {
  topic: "price" | "holders" | "concentration" | "supply" | "relative";
  text: string;
  tone: "up" | "down" | "neutral";
}

const tone = (x: number, flat = 0.05): Takeaway["tone"] => (Math.abs(x) < flat ? "neutral" : x > 0 ? "up" : "down");

export function circulatingShare(f: Pick<CoinFacts, "circulating" | "maxSupply" | "totalSupply">): number | null {
  const cap = f.maxSupply && f.maxSupply > 0 ? f.maxSupply : f.totalSupply && f.totalSupply > 0 ? f.totalSupply : null;
  if (!cap || !f.circulating || f.circulating <= 0) return null;
  return Math.min(1, f.circulating / cap);
}

export type HolderKind = "exchange" | "pool" | "locked" | "other";

export const HOLDER_KIND_LABEL: Record<HolderKind, string> = { exchange: "Exchange", pool: "Pool", locked: "Locked", other: "Label" };

const LOCKED_LABEL = /non-circulating|timelock|vesting|\block|treasury|\bteam\b|foundation|multisig|escrow|reserve/i;
const POOL_LABEL = /pool|liquidity|\blp\b|\bamm\b|staking/i;
const EXCHANGE_LABEL = /hot wallet|cold wallet|exchange|deposit|\b(binance|coinbase|kraken|okx|bybit|bitget|kucoin|gate\.io|htx|huobi|upbit|bitfinex|crypto\.com|robinhood|mexc)\b/i;

const NUMBERED_LABEL = /^(wallet|holder|address|account)?\s*#?\d+$/i;

export function holderKind(label: string | null | undefined): HolderKind | null {
  if (!label?.trim() || NUMBERED_LABEL.test(label.trim())) return null;
  if (LOCKED_LABEL.test(label)) return "locked";
  if (POOL_LABEL.test(label)) return "pool";
  if (EXCHANGE_LABEL.test(label)) return "exchange";
  return "other";
}

export interface SharedHolders {
  share: number;
  kinds: ("exchange" | "pool")[];
}

export function sharedHolders(holders: readonly { label?: string | null; percentage: number }[]): SharedHolders {
  let share = 0;
  const found = new Set<HolderKind>();
  for (const h of holders) {
    const kind = holderKind(h.label);
    if ((kind === "exchange" || kind === "pool") && Number.isFinite(h.percentage)) {
      share += h.percentage / 100;
      found.add(kind);
    }
  }
  return { share: Math.min(1, share), kinds: (["exchange", "pool"] as const).filter((k) => found.has(k)) };
}

export function sharedWords(kinds: SharedHolders["kinds"]): string {
  return kinds.length > 1 ? "exchange and pool wallets" : kinds[0] === "exchange" ? "exchange wallets" : "pool wallets";
}

export function significantShared(shared: SharedHolders | null | undefined): SharedHolders | null {
  return shared && shared.kinds.length > 0 && Math.round(shared.share * 100) >= 1 ? shared : null;
}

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
    const shared = significantShared(f.top10Shared);
    if (shared) {
      const rest = Math.max(0, f.top10Share - shared.share);
      out.push({
        topic: "concentration",
        text: `The 10 largest wallets hold ${pct}% of the supply, ${Math.round(shared.share * 100)}% of it in ${sharedWords(shared.kinds)}; leaving those out, ownership is ${concentrationRead(rest)}.`,
        tone: rest >= 0.6 ? "down" : "neutral",
      });
    } else {
      out.push({ topic: "concentration", text: `The 10 largest wallets hold ${pct}% of the supply: ownership is ${concentrationRead(f.top10Share)}.`, tone: pct >= 60 ? "down" : "neutral" });
    }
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

export function compareToBtc(symbol: string, coin: number, btc: number, period: Period): string {
  const when = WHEN[period];
  const nums = ` (${formatPct(coin)} vs ${formatPct(btc)})`;
  if (Math.abs(coin - btc) < 0.5) return `${symbol} moved about the same as Bitcoin ${when}${nums}.`;
  if (coin >= 0 && btc < 0) return `${symbol} rose while Bitcoin fell ${when}${nums}.`;
  if (coin < 0 && btc >= 0) return `${symbol} fell while Bitcoin rose ${when}${nums}.`;
  if (coin >= 0) return `${symbol} rose ${coin > btc ? "more" : "less"} than Bitcoin ${when}${nums}.`;
  return `${symbol} fell ${coin < btc ? "more" : "less"} than Bitcoin ${when}${nums}.`;
}

export function topShare(holders: readonly { percentage: number }[]): number | null {
  const valid = holders.filter((h) => Number.isFinite(h.percentage));
  if (valid.length === 0) return null;
  return Math.min(1, valid.reduce((s, h) => s + h.percentage, 0) / 100);
}
