import "server-only";
import {
  getCoinChart,
  getCoinMarkets,
  getDerivativeUnderlyings,
  getFearGreedChart,
  getGainersLosers,
  getGlobalRaw,
  getInsights,
  getNewCoins,
  getNews,
  getEntities,
  getPublicTreasury,
  getTreasuryTransactions,
  getRwaChart,
  getTrending,
  type MoverRow,
} from "../../coingecko/market";
import { mapLimit } from "../../concurrency";
import { cachedJson } from "../cache";
import { downsample } from "../flows";
import { aggregateOi, readFunding, readLeverage, type LeverageReading } from "../leverage";
import { buildFearGreed, type FearGreed } from "../sentiment";
import { matchEntity, summarizeHoldingChange, type HoldingChange } from "../treasury";
import { changeOver, clean, hasContinuousHistory, indexTo100, window, PERIODS, type Period, type Series } from "../series";
import { serverNow } from "../../clock";

// ---------------------------------------------------------------- sentiment

export async function getSentiment(): Promise<FearGreed | null> {
  const [g, chart] = await Promise.all([getGlobalRaw(), getFearGreedChart(31)]);
  return buildFearGreed(chart, g.fear_and_greed_index, g.updated_at * 1000);
}

// ---------------------------------------------------------------- leverage

export interface LeverageRow {
  id: string;
  symbol: string;
  name: string;
  openInterest: number;
  oiChange24hPct: number;
  priceChange24hPct: number;
  fundingRate: number;
  reading: LeverageReading;
}

export interface Leverage {
  /** Number of coins summed into `total`. */
  coins: number;
  /** Open-interest-weighted 24h price change across the same coins. */
  priceChange24hPct: number;
  total: number;
  change24hPct: number;
  change24hAbs: number;
  weightedFunding: number;
  fundingText: string;
  headline: LeverageReading;
  rows: LeverageRow[];
}

export async function getLeverage(): Promise<Leverage> {
  const raw = await getDerivativeUnderlyings(25);
  const rows: LeverageRow[] = raw
    .filter((u) => (u.open_interest ?? 0) > 0 && u.open_interest_change_percentage_24h !== null)
    .map((u) => ({
      id: u.id,
      symbol: u.symbol.toUpperCase(),
      name: u.name,
      openInterest: u.open_interest!,
      oiChange24hPct: u.open_interest_change_percentage_24h!,
      priceChange24hPct: u.price_change_percentage_24h ?? NaN,
      fundingRate: u.funding_rate ?? NaN,
      reading: readLeverage(u.price_change_percentage_24h ?? 0, u.open_interest_change_percentage_24h!),
    }));
  const agg = aggregateOi(rows);
  // Market-wide reading: OI-weighted price move vs total OI change.
  const weightedPrice = agg.total > 0 ? rows.reduce((s, r) => s + (Number.isFinite(r.priceChange24hPct) ? r.priceChange24hPct * r.openInterest : 0), 0) / agg.total : 0;
  return {
    ...agg,
    coins: rows.length,
    priceChange24hPct: weightedPrice,
    fundingText: readFunding(agg.weightedFunding),
    headline: readLeverage(weightedPrice, agg.change24hPct),
    rows: rows.slice(0, 10),
  };
}

// ---------------------------------------------------------------- movers & new coins

const DURATION: Record<Period, "24h" | "7d" | "30d"> = { "1D": "24h", "1W": "7d", "1M": "30d" };
/** Ignore thinly traded coins: a big % on tiny volume isn't a market story. */
const MIN_MOVER_VOLUME = 1_000_000;

export type Movers = Record<Period, { gainers: MoverRow[]; losers: MoverRow[]; hidden: number }>;

const MOVERS_SHOWN = 8;

/**
 * Biggest gains and drops among the top 1,000 coins. Two filters keep them honest:
 *  - at least $1M traded in 24h (a big % on tiny volume isn't a market story)
 *  - continuous price history on CoinGecko (thinly tracked coins print absurd moves);
 *    coins that fail are counted in `hidden` so the UI can say so.
 */
export async function getMovers(): Promise<Movers> {
  const lists = await Promise.all(PERIODS.map((p) => getGainersLosers(DURATION[p])));
  const liquid = (m: MoverRow) => (m.volume24h ?? 0) >= MIN_MOVER_VOLUME;
  // Check history only for coins that could be shown (a few extra in case some fail).
  const candidates = new Set(lists.flatMap((r) => [...r.gainers.filter(liquid).slice(0, MOVERS_SHOWN + 4), ...r.losers.filter(liquid).slice(0, MOVERS_SHOWN + 4)].map((m) => m.id)));
  const now = serverNow();
  const checks = await mapLimit([...candidates], 8, async (id) => hasContinuousHistory((await getCoinChart(id, 2)).prices, now));
  const tracked = new Set([...candidates].filter((id, i) => {
    const c = checks[i];
    // If the history request itself fails, don't hide the coin over our own error.
    return c.status === "rejected" || c.value;
  }));
  const out = {} as Movers;
  PERIODS.forEach((p, i) => {
    // Walk the ranked list (only the part we checked), show tracked coins, count the skipped ones.
    const pick = (rows: MoverRow[]) => {
      const shown: MoverRow[] = [];
      let hidden = 0;
      for (const m of rows.filter(liquid).slice(0, MOVERS_SHOWN + 4)) {
        if (shown.length >= MOVERS_SHOWN) break;
        if (tracked.has(m.id)) shown.push(m);
        else hidden++;
      }
      return { shown, hidden };
    };
    const g = pick(lists[i].gainers);
    const l = pick(lists[i].losers);
    out[p] = { gainers: g.shown, losers: l.shown, hidden: g.hidden + l.hidden };
  });
  return out;
}

export interface NewCoin {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  listedAt: number;
  price: number;
  marketCap: number | null;
  volume24h: number;
  change24h: number | null;
}

/** Most recently listed coins on CoinGecko that already trade with real volume. */
export async function getNewlyListed(limit = 10): Promise<NewCoin[]> {
  const list = await getNewCoins();
  const recent = list.slice(0, 100);
  const markets = await getCoinMarkets({ ids: recent.map((c) => c.id), perPage: 100, ttl: 600 });
  const byId = new Map(markets.map((m) => [m.id, m]));
  return recent
    .map((c) => {
      const m = byId.get(c.id);
      if (!m || m.current_price === null || (m.total_volume ?? 0) < 50_000) return null;
      return {
        id: c.id,
        symbol: c.symbol.toUpperCase(),
        name: c.name,
        image: m.image ?? null,
        listedAt: c.activated_at * 1000,
        price: m.current_price,
        marketCap: m.market_cap || null,
        volume24h: m.total_volume ?? 0,
        change24h: m.price_change_percentage_24h,
      };
    })
    .filter((x): x is NewCoin => x !== null)
    .slice(0, limit);
}

// ---------------------------------------------------------------- news & insights

export interface CoinRef {
  id: string;
  symbol: string;
  image: string | null;
  change24h: number | null;
}

export interface InsightItem {
  title: string;
  description: string;
  postedAt: number;
  coins: CoinRef[];
}

export interface NewsItem {
  title: string;
  url: string;
  image: string | null;
  source: string | null;
  postedAt: number;
}

export async function getInsightsAndNews(): Promise<{ insights: InsightItem[]; news: NewsItem[] }> {
  const [insights, news] = await Promise.all([getInsights(), getNews()]);
  const ids = [...new Set(insights.flatMap((i) => i.related_coin_ids))].slice(0, 100);
  const coins = ids.length ? await getCoinMarkets({ ids, perPage: 100, ttl: 600 }) : [];
  const ref = new Map(coins.map((c) => [c.id, { id: c.id, symbol: c.symbol.toUpperCase(), image: c.image ?? null, change24h: c.price_change_percentage_24h }]));
  return {
    insights: insights.map((i) => ({
      title: i.title,
      description: i.description,
      postedAt: Date.parse(i.posted_at),
      coins: i.related_coin_ids.map((id) => ref.get(id)).filter((c): c is CoinRef => !!c),
    })),
    // CoinGecko sometimes lists the same article twice.
    news: news.filter((n, i, all) => all.findIndex((m) => m.url === n.url) === i).map((n) => ({
      title: n.title,
      url: n.url,
      image: isImageUrl(n.image) ? n.image : null,
      source: n.source_name ?? null,
      postedAt: Date.parse(n.posted_at),
    })),
  };
}

/**
 * News thumbnails often have odd file names (e.g. "data.?1796210098") but are served with a
 * proper image content type, so we only require a valid https URL. The UI hides images that fail to load.
 */
export function isImageUrl(url: string | null | undefined): url is string {
  if (!url) return false;
  try {
    return new URL(url).protocol === "https:";
  } catch {
    return false;
  }
}

// ---------------------------------------------------------------- trending searches

export interface Trending {
  coins: { id: string; symbol: string; name: string; image: string | null; rank: number | null; change24h: number | null }[];
  categories: { name: string; slug: string; marketCap: number | null; change24h: number | null; coins: number | null }[];
}

export async function getTrendingSearches(): Promise<Trending> {
  const t = await getTrending();
  return {
    coins: t.coins.slice(0, 10).map(({ item }) => ({
      id: item.id,
      symbol: item.symbol.toUpperCase(),
      name: item.name,
      image: item.small ?? null,
      rank: item.market_cap_rank,
      change24h: item.data?.price_change_percentage_24h?.usd ?? null,
    })),
    categories: t.categories.slice(0, 6).map((c) => ({
      name: c.name,
      slug: c.slug,
      marketCap: c.data?.market_cap ?? null,
      change24h: c.data?.market_cap_change_percentage_24h?.usd ?? null,
      coins: c.coins_count !== null && c.coins_count !== undefined ? Number(c.coins_count) : null,
    })),
  };
}

// ---------------------------------------------------------------- crypto vs traditional assets

export interface TradfiAsset {
  id: string;
  label: string;
  kind: "crypto" | "stock" | "etf" | "commodity";
  price: number;
  change: Partial<Record<Period, number>>;
  /** Performance indexed to 100 at the start of each period. */
  index: Partial<Record<Period, Series>>;
}

const TRADFI: { id: string; label: string; kind: TradfiAsset["kind"]; source: "coin" | "rwa" }[] = [
  { id: "bitcoin", label: "Bitcoin", kind: "crypto", source: "coin" },
  { id: "ethereum", label: "Ethereum", kind: "crypto", source: "coin" },
  { id: "solana", label: "Solana", kind: "crypto", source: "coin" },
  { id: "gold", label: "Gold", kind: "commodity", source: "rwa" },
  { id: "silver", label: "Silver", kind: "commodity", source: "rwa" },
  { id: "spdr-s-p-500-etf-trust", label: "S&P 500", kind: "etf", source: "rwa" },
  { id: "invesco-qqq-etf", label: "Nasdaq 100", kind: "etf", source: "rwa" },
  { id: "nvidia", label: "Nvidia", kind: "stock", source: "rwa" },
];

/**
 * Crypto vs stocks and commodities, all on the same hourly clock. Stocks, ETFs and
 * commodities use CoinGecko's tokenized prices (they trade 24/7, so weekend moves show up).
 */
export function getTradfi(): Promise<TradfiAsset[]> {
  return cachedJson("tradfi:v2", 30 * 60, async () => {
    const results = await mapLimit(TRADFI, 4, async (a) => {
      const raw = a.source === "coin" ? (await getCoinChart(a.id, 31)).prices : await getRwaChart(a.id, 31);
      const hourly = clean(raw);
      const change: TradfiAsset["change"] = {};
      const index: TradfiAsset["index"] = {};
      for (const p of PERIODS) {
        const c = changeOver(hourly, p);
        if (c) change[p] = c.pct;
        const w = window(hourly, p);
        if (w.length > 1) index[p] = indexTo100(p === "1M" ? downsample(w, 4 * 3_600_000) : w);
      }
      return { id: a.id, label: a.label, kind: a.kind, price: hourly[hourly.length - 1]?.[1] ?? NaN, change, index };
    });
    return results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  });
}

// ---------------------------------------------------------------- public treasuries

export interface TreasuryHolder {
  name: string;
  ticker: string | null;
  country: string | null;
  holdings: number;
  valueUsd: number;
  costUsd: number | null;
  pnlPct: number | null;
  /** Disclosed buys/sells over the last 30 days; null if the holder couldn't be matched. */
  change: HoldingChange | null;
}

export interface Treasury {
  coin: "bitcoin" | "ethereum" | "solana";
  symbol: string;
  totalHoldings: number;
  totalValueUsd: number;
  /** Percent (0–100) of the coin's market cap held by these companies. */
  shareOfSupply: number;
  companies: TreasuryHolder[];
  /** Across the holders shown: how many added, reduced or held over 30 days. */
  activity: { added: number; reduced: number; unchanged: number; netAdded: number };
}

/**
 * Public treasuries per coin, top 8 holders by value, each with its 30-day change
 * built from its disclosed transactions. Cached for 1 hour (holdings change slowly,
 * and this needs one transaction call per holder).
 */
export function getTreasuries(): Promise<Treasury[]> {
  return cachedJson("treasuries:v2", 3600, async () => {
    const coins = [
      { coin: "bitcoin", symbol: "BTC" },
      { coin: "ethereum", symbol: "ETH" },
      { coin: "solana", symbol: "SOL" },
    ] as const;
    const [entities, now] = [await getEntities().catch(() => []), serverNow()];
    const results = await mapLimit([...coins], 3, async ({ coin, symbol }) => {
      const t = await getPublicTreasury(coin);
      const top = [...t.companies].sort((a, b) => b.total_current_value_usd - a.total_current_value_usd).slice(0, 8);
      const changes = await mapLimit(top, 4, async (c) => {
        const id = matchEntity({ name: c.name, symbol: c.symbol }, entities);
        if (!id) return null;
        return summarizeHoldingChange(await getTreasuryTransactions(id, coin), now);
      });
      const companies: TreasuryHolder[] = top.map((c, i) => {
        const cost = c.total_entry_value_usd && c.total_entry_value_usd > 0 ? c.total_entry_value_usd : null;
        const ch = changes[i];
        return {
          name: c.name,
          ticker: c.symbol ?? null,
          country: c.country ?? null,
          holdings: c.total_holdings,
          valueUsd: c.total_current_value_usd,
          costUsd: cost,
          pnlPct: cost ? (c.total_current_value_usd / cost - 1) * 100 : null,
          change: ch.status === "fulfilled" ? ch.value : null,
        };
      });
      const known = companies.map((c) => c.change).filter((c): c is HoldingChange => !!c && c.status !== "unknown");
      return {
        coin,
        symbol,
        totalHoldings: t.total_holdings,
        totalValueUsd: t.total_value_usd,
        shareOfSupply: t.market_cap_dominance,
        companies,
        activity: {
          added: known.filter((c) => c.status === "added").length,
          reduced: known.filter((c) => c.status === "reduced").length,
          unchanged: known.filter((c) => c.status === "unchanged").length,
          netAdded: known.reduce((s, c) => s + c.net, 0),
        },
      } satisfies Treasury;
    });
    return results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  });
}
