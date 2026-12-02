import { z } from "zod";
import type { Candle } from "../score/types";
import { cgGet } from "./client";

/**
 * Typed wrappers for the CoinGecko endpoints Daybreak uses.
 * Onchain endpoints use the GeckoTerminal-style JSON:API shape (data / included).
 * Solana's onchain network ID is "solana"; its coin asset platform ID is also "solana".
 */

export const SOLANA = "solana";

const num = z.union([z.string(), z.number(), z.null()]).transform((v) => (v === null ? NaN : Number(v)));
const windows = <T extends z.ZodTypeAny>(t: T) =>
  z.object({ m5: t.optional(), m15: t.optional(), m30: t.optional(), h1: t.optional(), h6: t.optional(), h24: t.optional() });
const tx = z.object({
  buys: z.number().default(0),
  sells: z.number().default(0),
  buyers: z.number().nullish(),
  sellers: z.number().nullish(),
  unique_traders: z.number().nullish(),
});

const PoolSchema = z.object({
  id: z.string(),
  attributes: z.object({
    address: z.string(),
    name: z.string(),
    pool_created_at: z.string().nullable(),
    base_token_price_usd: num,
    reserve_in_usd: num,
    fdv_usd: num.optional(),
    market_cap_usd: num.optional(),
    price_change_percentage: windows(num),
    transactions: windows(tx),
    volume_usd: windows(num),
  }),
  relationships: z.object({
    base_token: z.object({ data: z.object({ id: z.string() }) }),
    quote_token: z.object({ data: z.object({ id: z.string() }) }),
    dex: z.object({ data: z.object({ id: z.string() }) }).optional(),
  }),
});

const IncludedSchema = z.object({
  id: z.string(),
  type: z.string(),
  attributes: z
    .object({
      address: z.string().optional(),
      name: z.string().optional(),
      symbol: z.string().optional(),
      image_url: z.string().nullish(),
      coingecko_coin_id: z.string().nullish(),
    })
    .passthrough(),
});

const PoolListSchema = z.object({ data: z.array(PoolSchema), included: z.array(IncludedSchema).optional() });

export interface Pool {
  id: string;
  address: string;
  name: string;
  createdAt: Date | null;
  priceUsd: number;
  reserveUsd: number;
  fdvUsd: number;
  marketCapUsd: number;
  priceChange: { m5: number; h1: number; h6: number; h24: number };
  volume: { m5: number; h1: number; h6: number; h24: number };
  tx: { h1: z.infer<typeof tx>; h6: z.infer<typeof tx>; h24: z.infer<typeof tx> };
  dex: { id: string; name: string } | null;
  baseToken: Token;
  quoteToken: Token;
}

export interface Token {
  id: string;
  address: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  coingeckoId: string | null;
}

const MISSING = "missing.png";

function normalizePools(raw: unknown): Pool[] {
  const parsed = PoolListSchema.parse(raw);
  const inc = new Map((parsed.included ?? []).map((i) => [i.id, i]));
  const token = (id: string): Token => {
    const t = inc.get(id)?.attributes;
    const image = t?.image_url && !t.image_url.includes(MISSING) ? t.image_url : null;
    return {
      id,
      address: t?.address ?? id.replace(/^solana_/, ""),
      name: t?.name ?? "",
      symbol: t?.symbol ?? "",
      imageUrl: image,
      coingeckoId: t?.coingecko_coin_id ?? null,
    };
  };
  const emptyTx = { buys: 0, sells: 0 };
  return parsed.data.map((p) => {
    const a = p.attributes;
    const dexId = p.relationships.dex?.data.id;
    return {
      id: p.id,
      address: a.address,
      name: a.name,
      createdAt: a.pool_created_at ? new Date(a.pool_created_at) : null,
      priceUsd: a.base_token_price_usd,
      reserveUsd: a.reserve_in_usd,
      fdvUsd: a.fdv_usd ?? NaN,
      marketCapUsd: a.market_cap_usd ?? NaN,
      priceChange: {
        m5: a.price_change_percentage.m5 ?? NaN,
        h1: a.price_change_percentage.h1 ?? NaN,
        h6: a.price_change_percentage.h6 ?? NaN,
        h24: a.price_change_percentage.h24 ?? NaN,
      },
      volume: {
        m5: a.volume_usd.m5 ?? 0,
        h1: a.volume_usd.h1 ?? 0,
        h6: a.volume_usd.h6 ?? 0,
        h24: a.volume_usd.h24 ?? 0,
      },
      tx: {
        h1: a.transactions.h1 ?? tx.parse(emptyTx),
        h6: a.transactions.h6 ?? tx.parse(emptyTx),
        h24: a.transactions.h24 ?? tx.parse(emptyTx),
      },
      dex: dexId ? { id: dexId, name: String(inc.get(dexId)?.attributes.name ?? dexId) } : null,
      baseToken: token(p.relationships.base_token.data.id),
      quoteToken: token(p.relationships.quote_token.data.id),
    };
  });
}

// ---------------------------------------------------------------- pools

export type MegafilterSort =
  | "h24_volume_usd_desc"
  | "h24_trending"
  | "h6_trending"
  | "pool_created_at_desc"
  | "reserve_in_usd_desc"
  | "h24_tx_count_desc";

/** GET /onchain/pools/megafilter (Analyst plan+). 20 pools per page. */
export async function poolsMegafilter(opts: {
  sort: MegafilterSort;
  page?: number;
  reserveMin?: number;
  volumeH24Min?: number;
  createdHourMin?: number;
  createdHourMax?: number;
  ttl?: number;
}): Promise<Pool[]> {
  const raw = await cgGet(
    "/onchain/pools/megafilter",
    {
      networks: SOLANA,
      sort: opts.sort,
      page: opts.page ?? 1,
      include: "base_token,quote_token,dex",
      reserve_in_usd_min: opts.reserveMin,
      h24_volume_usd_min: opts.volumeH24Min,
      pool_created_hour_min: opts.createdHourMin,
      pool_created_hour_max: opts.createdHourMax,
    },
    opts.ttl ?? 120,
  );
  return normalizePools(raw);
}

/** GET /onchain/networks/solana/trending_pools */
export async function trendingPools(duration: "5m" | "1h" | "6h" | "24h" = "24h", page = 1): Promise<Pool[]> {
  const raw = await cgGet(
    `/onchain/networks/${SOLANA}/trending_pools`,
    { duration, page, include: "base_token,quote_token,dex" },
    120,
  );
  return normalizePools(raw);
}

/** GET /onchain/networks/solana/new_pools */
export async function newPools(page = 1): Promise<Pool[]> {
  const raw = await cgGet(`/onchain/networks/${SOLANA}/new_pools`, { page, include: "base_token,quote_token,dex" }, 120);
  return normalizePools(raw);
}

/** GET /onchain/networks/solana/pools/{address}/ohlcv/{timeframe} — returns candles ascending. */
export async function poolOhlcv(
  address: string,
  opts: { timeframe?: "minute" | "hour" | "day"; aggregate?: number; limit?: number; ttl?: number } = {},
): Promise<Candle[]> {
  const raw = await cgGet<{ data: { attributes: { ohlcv_list: number[][] } } }>(
    `/onchain/networks/${SOLANA}/pools/${address}/ohlcv/${opts.timeframe ?? "hour"}`,
    { aggregate: opts.aggregate ?? 1, limit: opts.limit ?? 200, currency: "usd", include_empty_intervals: true },
    opts.ttl ?? 600,
  );
  return raw.data.attributes.ohlcv_list
    .map(([t, o, h, l, c, v]) => ({ t, o, h, l, c, v }))
    .sort((a, b) => a.t - b.t);
}

/**
 * GET /onchain/networks/solana/tokens/{address}/ohlcv/{timeframe} (Analyst plan+).
 * Aggregates the token's trading across its pools. Returns candles ascending.
 */
export async function tokenOhlcv(
  address: string,
  opts: { timeframe?: "minute" | "hour" | "day"; aggregate?: number; limit?: number; ttl?: number } = {},
): Promise<Candle[]> {
  const raw = await cgGet<{ data: { attributes: { ohlcv_list: number[][] } } }>(
    `/onchain/networks/${SOLANA}/tokens/${address}/ohlcv/${opts.timeframe ?? "hour"}`,
    { aggregate: opts.aggregate ?? 1, limit: opts.limit ?? 200, currency: "usd", include_empty_intervals: true },
    opts.ttl ?? 600,
  );
  return raw.data.attributes.ohlcv_list
    .map(([t, o, h, l, c, v]) => ({ t, o, h, l, c, v }))
    .sort((a, b) => a.t - b.t);
}

const TokenDataSchema = z.object({
  data: z.array(
    z.object({
      attributes: z.object({
        address: z.string(),
        name: z.string(),
        symbol: z.string(),
        image_url: z.string().nullish(),
        coingecko_coin_id: z.string().nullish(),
        price_usd: num,
        fdv_usd: num.optional(),
        market_cap_usd: num.optional(),
        total_reserve_in_usd: num,
        volume_usd: z.object({ h24: num.optional() }).passthrough(),
      }),
    }),
  ),
});

export interface TokenData {
  address: string;
  name: string;
  symbol: string;
  imageUrl: string | null;
  coingeckoId: string | null;
  priceUsd: number;
  fdvUsd: number;
  marketCapUsd: number;
  /** Liquidity summed across all of the token's pools. */
  totalReserveUsd: number;
  volumeH24: number;
}

/** GET /onchain/networks/solana/tokens/multi/{addresses} — up to 30 tokens per call. */
export async function tokensMulti(addresses: string[]): Promise<TokenData[]> {
  const out: TokenData[] = [];
  for (let i = 0; i < addresses.length; i += 30) {
    const chunk = addresses.slice(i, i + 30);
    const raw = await cgGet(`/onchain/networks/${SOLANA}/tokens/multi/${chunk.join(",")}`, {}, 120);
    for (const t of TokenDataSchema.parse(raw).data) {
      const a = t.attributes;
      out.push({
        address: a.address,
        name: a.name,
        symbol: a.symbol,
        imageUrl: a.image_url && !a.image_url.includes(MISSING) ? a.image_url : null,
        coingeckoId: a.coingecko_coin_id ?? null,
        priceUsd: a.price_usd,
        fdvUsd: a.fdv_usd ?? NaN,
        marketCapUsd: a.market_cap_usd ?? NaN,
        totalReserveUsd: a.total_reserve_in_usd,
        volumeH24: a.volume_usd.h24 ?? NaN,
      });
    }
  }
  return out;
}

/** GET /onchain/networks/solana/tokens/{address}/holders_chart */
export async function holdersChart(tokenAddress: string, days: 7 | 30 | 365 = 7): Promise<{ t: number; holders: number }[]> {
  const raw = await cgGet<{ data: { attributes: { token_holders_list: [string, number][] } } }>(
    `/onchain/networks/${SOLANA}/tokens/${tokenAddress}/holders_chart`,
    { days },
    3600,
  );
  return raw.data.attributes.token_holders_list.map(([ts, n]) => ({ t: Date.parse(ts) / 1000, holders: n }));
}

// ---------------------------------------------------------------- coins & sectors

const CoinMarketSchema = z.object({
  id: z.string(),
  symbol: z.string(),
  name: z.string(),
  image: z.string().nullish(),
  current_price: z.number().nullable(),
  market_cap: z.number().nullable(),
  total_volume: z.number().nullable(),
  price_change_percentage_24h: z.number().nullable(),
});
export type CoinMarket = z.infer<typeof CoinMarketSchema>;

/** GET /coins/megafilter — Solana-platform coins in a category, by market cap. 20 per page. */
export async function solanaCoinsInCategory(category: string, page = 1): Promise<CoinMarket[]> {
  const raw = await cgGet(
    "/coins/megafilter",
    { vs_currency: "usd", asset_platform_id: SOLANA, category, order: "market_cap_desc", page },
    3600,
  );
  return z.array(CoinMarketSchema).parse(raw);
}

/** GET /coins/{id}/market_chart — daily points, ascending. Last point is "now". */
export async function coinMarketChart(id: string, days = 30) {
  const raw = await cgGet<{ prices: [number, number][]; market_caps: [number, number][]; total_volumes: [number, number][] }>(
    `/coins/${id}/market_chart`,
    { vs_currency: "usd", days, interval: "daily" },
    3600,
  );
  return raw;
}

/** GET /coins/markets — bulk price lookup by CoinGecko IDs. */
export async function coinMarkets(ids: string[]): Promise<CoinMarket[]> {
  if (ids.length === 0) return [];
  const raw = await cgGet("/coins/markets", { vs_currency: "usd", ids: ids.join(","), per_page: 250 }, 120);
  return z.array(CoinMarketSchema).parse(raw);
}

// ---------------------------------------------------------------- wallets

const WalletSchema = z.object({
  data: z.object({
    attributes: z.object({
      total_value_usd: num,
      balances: z.array(
        z.object({
          address: z.string(),
          token_type: z.string().nullish(),
          name: z.string().nullish(),
          symbol: z.string().nullish(),
          coingecko_coin_id: z.string().nullish(),
          balance: num,
          price_usd: num,
          value_usd: num,
          h24_price_change_percentage: num.optional(),
          total_reserve_in_usd: num.optional(),
        }),
      ),
    }),
  }),
});

/** GET /onchain/wallets/{address}/balances?networks=solana — SPL holdings with USD values and CoinGecko IDs. */
export async function walletBalances(address: string, minValueUsd = 1) {
  const raw = await cgGet(
    `/onchain/wallets/${address}/balances`,
    { networks: SOLANA, sort: "value_usd_desc", value_usd_min: minValueUsd, per_page: 50 },
    300,
  );
  return WalletSchema.parse(raw).data.attributes;
}
