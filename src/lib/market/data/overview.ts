import "server-only";
import { getCoinChart, getCoinMarkets, getGlobalRaw, getMarketCapChart, type CoinMarket } from "../../coingecko/market";
import { changeOver, clean, PERIOD_MS, valueAt, window, type Period, type Series } from "../series";
import { downsample } from "../flows";
import { pickMarketTotal } from "../market-total";

export interface PeriodChange {
  pct: number;
  abs: number;
  fromT: number;
}

export interface Overview {
  totalMarketCap: number;
  totalVolume: number;
  volumeChange24hPct: number | null;
  change: Partial<Record<Period, PeriodChange>>;
  dominance: { btc: number; eth: number };
  activeCoins: number;
  markets: number;
  chart: Record<Period, Series>;
  updatedAt: number;
  totalSource: "global" | "chart";
}

export async function getOverview(): Promise<Overview> {
  const [g, day, month, top] = await Promise.all([getGlobalRaw(), getMarketCapChart(1), getMarketCapChart(31), getCoinMarkets({ perPage: 100, ttl: 120 })]);
  const intraday = clean(day.market_cap);
  const picked = pickMarketTotal({
    global: { total: g.total_market_cap.usd, change24hPct: g.market_cap_change_percentage_24h_usd, at: g.updated_at * 1000 },
    day: intraday,
    top: top.map((c) => ({ marketCap: c.market_cap, change24hPct: c.price_change_percentage_24h })),
  });
  if (!picked) throw new Error("CoinGecko's total market value disagrees with its own top 100 coins and its hourly chart is out of date");
  const total = picked.total;
  const now = picked.at;
  const scale = g.total_market_cap.usd / total;
  const daily = clean(month.market_cap);
  const day1 = picked.change24hPct;
  const change: Overview["change"] =
    day1 === null ? {} : { "1D": { pct: day1, abs: total - total / (1 + day1 / 100), fromT: now - PERIOD_MS["1D"] } };
  for (const p of ["1W", "1M"] as Period[]) {
    const target = now - PERIOD_MS[p];
    const from = valueAt(daily, target, 12 * 3_600_000);
    const fromT = daily.find(([t]) => Math.abs(t - target) <= 12 * 3_600_000)?.[0];
    if (from !== undefined && fromT !== undefined) change[p] = { pct: (total / from - 1) * 100, abs: total - from, fromT };
  }
  const withLive = (s: Series): Series => [...s.filter(([t]) => t < now), [now, total]];
  return {
    totalMarketCap: total,
    totalVolume: g.total_volume.usd,
    volumeChange24hPct: g.volume_change_percentage_24h_usd ?? null,
    change,
    dominance: { btc: (g.market_cap_percentage.btc ?? NaN) * scale, eth: (g.market_cap_percentage.eth ?? NaN) * scale },
    activeCoins: g.active_cryptocurrencies,
    markets: g.markets,
    chart: {
      "1D": withLive(intraday),
      "1W": withLive(window(daily, "1W")),
      "1M": withLive(window(daily, "1M")),
    },
    updatedAt: now,
    totalSource: picked.source,
  };
}

export interface AssetDetail {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  price: number;
  marketCap: number;
  volume24h: number;
  change: Partial<Record<Period, { pct: number; abs: number }>>;
  chart: Record<Period, Series>;
}

export async function getAssetDetail(id: string): Promise<AssetDetail> {
  const [[m], day, month] = await Promise.all([getCoinMarkets({ ids: [id], perPage: 1 }), getCoinChart(id, 1), getCoinChart(id, 31)]);
  if (!m) throw new Error(`No market data for ${id}`);
  const intraday = clean(day.prices);
  const hourly = clean(month.prices);
  const change: AssetDetail["change"] = {};
  const d = changeOver(intraday, "1D");
  if (d) change["1D"] = { pct: d.pct, abs: d.abs };
  for (const p of ["1W", "1M"] as Period[]) {
    const c = changeOver(hourly, p);
    if (c) change[p] = { pct: c.pct, abs: c.abs };
  }
  return {
    id,
    symbol: m.symbol.toUpperCase(),
    name: m.name,
    image: m.image ?? null,
    price: m.current_price ?? NaN,
    marketCap: m.market_cap ?? NaN,
    volume24h: m.total_volume ?? NaN,
    change,
    chart: {
      "1D": downsample(intraday, 15 * 60_000),
      "1W": window(hourly, "1W"),
      "1M": downsample(window(hourly, "1M"), 4 * 3_600_000),
    },
  };
}

export interface TickerItem {
  id: string;
  symbol: string;
  price: number;
  change24h: number | null;
}

export async function getTicker(): Promise<TickerItem[]> {
  const [rows, stables] = await Promise.all([
    getCoinMarkets({ perPage: 50, ttl: 60 }),
    getCoinMarkets({ category: "stablecoins", perPage: 100, ttl: 6 * 3600 }),
  ]);
  const stableIds = new Set(stables.map((c: CoinMarket) => c.id));
  return rows
    .filter((r) => !stableIds.has(r.id) && r.current_price !== null && r.price_change_percentage_24h !== null)
    .slice(0, 24)
    .map((r) => ({ id: r.id, symbol: r.symbol.toUpperCase(), price: r.current_price!, change24h: r.price_change_percentage_24h }));
}

export interface PulseItem {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  price: number;
  change24h: number | null;
  change7d: number | null;
  sparkline: number[];
}

export async function getPulse(): Promise<PulseItem[]> {
  const [rows, stables] = await Promise.all([
    getCoinMarkets({ perPage: 12, sparkline: true, ttl: 120 }),
    getCoinMarkets({ category: "stablecoins", perPage: 100, ttl: 6 * 3600 }),
  ]);
  const stableIds = new Set(stables.map((c) => c.id));
  return rows
    .filter((r) => !stableIds.has(r.id) && r.current_price !== null && (r.sparkline_in_7d?.price.length ?? 0) > 1)
    .slice(0, 4)
    .map((r) => ({
      id: r.id,
      symbol: r.symbol.toUpperCase(),
      name: r.name,
      image: r.image ?? null,
      price: r.current_price!,
      change24h: r.price_change_percentage_24h,
      change7d: r.price_change_percentage_7d_in_currency ?? null,
      sparkline: r.sparkline_in_7d!.price,
    }));
}
