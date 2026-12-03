import { formatPct, formatUsd } from "../format";
import type { BucketResult } from "./flows";
import { PERIODS, window, type Period, type Series } from "./series";

export interface StablecoinRow {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  supply: number;
  change: Partial<Record<Period, { abs: number; pct: number }>>;
}

export interface StablecoinPeriod {
  change: { abs: number; pct: number };
  series: Series;
  tone: "up" | "down" | "neutral";
  text: string;
}

export interface StablecoinView {
  total: number;
  coins: number;
  rows: StablecoinRow[];
  periods: Partial<Record<Period, StablecoinPeriod>>;
}

const WHEN: Record<Period, string> = { "1D": "today", "1W": "this week", "1M": "over the past 30 days" };
const FLAT_PCT = 0.05;

const fromPct = (now: number, pct: number) => now - now / (1 + pct / 100);

export function buildStablecoins(bucket: BucketResult): StablecoinView | null {
  if (bucket.members.length === 0 || bucket.marketCap <= 0) return null;
  const rows: StablecoinRow[] = [...bucket.members]
    .sort((a, b) => b.marketCap - a.marketCap)
    .map((m) => {
      const change: StablecoinRow["change"] = {};
      for (const p of PERIODS) {
        const pct = m.change[p];
        if (pct !== undefined && Number.isFinite(pct) && pct > -100) change[p] = { abs: fromPct(m.marketCap, pct), pct };
      }
      return { id: m.id, symbol: m.symbol.toUpperCase(), name: m.name, image: m.image, supply: m.marketCap, change };
    });

  const periods: StablecoinView["periods"] = {};
  for (const p of PERIODS) {
    const c = bucket.change[p];
    if (!c) continue;
    const tone = Math.abs(c.pct) < FLAT_PCT ? "neutral" : c.abs > 0 ? "up" : "down";
    const lead =
      tone === "neutral"
        ? `Stablecoin supply barely moved ${WHEN[p]}.`
        : tone === "up"
          ? `Stablecoin supply grew ${formatUsd(c.abs)} (${formatPct(c.pct, { digits: 2 })}) ${WHEN[p]}: new dollars were minted, ready to buy crypto.`
          : `Stablecoin supply shrank ${formatUsd(-c.abs)} (${formatPct(c.pct, { digits: 2 })}) ${WHEN[p]}: dollars were redeemed and left crypto.`;
    const mover = rows.filter((r) => r.change[p]).sort((a, b) => Math.abs(b.change[p]!.abs) - Math.abs(a.change[p]!.abs))[0];
    const moverText = mover && Math.abs(mover.change[p]!.pct) >= FLAT_PCT ? ` Biggest change: ${mover.symbol} ${mover.change[p]!.abs > 0 ? "+" : "-"}${formatUsd(Math.abs(mover.change[p]!.abs))} (${formatPct(mover.change[p]!.pct, { digits: 2 })}).` : "";
    periods[p] = { change: c, series: window(bucket.series, p), tone, text: lead + moverText };
  }
  return { total: bucket.marketCap, coins: rows.length, rows, periods };
}
