import { z } from "zod";
import { cgGet } from "./client";

/**
 * Typed wrappers for CoinGecko's market-wide endpoints (global, sentiment,
 * derivatives, categories, movers, news, RWAs, treasuries). Each schema was
 * written against a real response; see src/lib/coingecko/__tests__/market.schemas.test.ts.
 */

const pair = z.tuple([z.number(), z.number()]);
const numStr = z.union([z.string(), z.number()]).transform(Number);

// ---------------------------------------------------------------- global

export const GlobalSchema = z.object({
  data: z.object({
    active_cryptocurrencies: z.number(),
    markets: z.number(),
    total_market_cap: z.record(z.string(), z.number()),
    total_volume: z.record(z.string(), z.number()),
    market_cap_percentage: z.record(z.string(), z.number()),
    market_cap_change_percentage_24h_usd: z.number(),
    volume_change_percentage_24h_usd: z.number().optional(),
    updated_at: z.number(),
    fear_and_greed_index: z.object({ value: z.number(), sentiment: z.string() }).optional(),
  }),
});
export async function getGlobalRaw() {
  return GlobalSchema.parse(await cgGet("/global", {}, 120)).data;
}

export const MarketCapChartSchema = z.object({
  market_cap_chart: z.object({ market_cap: z.array(pair), volume: z.array(pair) }),
});
/** Total crypto market cap + volume history. days=1 → ~hourly, days>1 → daily points. */
export async function getMarketCapChart(days: number) {
  return MarketCapChartSchema.parse(
    await cgGet("/global/market_cap_chart", { days, vs_currency: "usd" }, days <= 1 ? 300 : 1800),
  ).market_cap_chart;
}

export const FearGreedSchema = z.object({ fear_and_greed: z.array(z.tuple([z.number(), z.number(), z.string()])) });
export async function getFearGreedChart(days: number) {
  return FearGreedSchema.parse(await cgGet("/global/fear_and_greed_chart", { days }, 1800)).fear_and_greed;
}

export const DefiSchema = z.object({
  data: z.object({ defi_market_cap: numStr, defi_dominance: numStr, trading_volume_24h: numStr }),
});
export async function getDefiGlobal() {
  return DefiSchema.parse(await cgGet("/global/decentralized_finance_defi", {}, 600)).data;
}

// ---------------------------------------------------------------- coins

export const CoinMarketSchema = z.object({
  id: z.string(),
  symbol: z.string(),
  name: z.string(),
  image: z.string().nullish(),
  current_price: z.number().nullable(),
  market_cap: z.number().nullable(),
  market_cap_rank: z.number().nullable().optional(),
  total_volume: z.number().nullable(),
  price_change_percentage_24h: z.number().nullable(),
  price_change_percentage_24h_in_currency: z.number().nullable().optional(),
  price_change_percentage_7d_in_currency: z.number().nullable().optional(),
  price_change_percentage_30d_in_currency: z.number().nullable().optional(),
  sparkline_in_7d: z.object({ price: z.array(z.number()) }).nullish(),
});
export type CoinMarket = z.infer<typeof CoinMarketSchema>;

export async function getCoinMarkets(opts: {
  ids?: string[];
  category?: string;
  perPage?: number;
  page?: number;
  sparkline?: boolean;
  ttl?: number;
  order?: "market_cap_desc" | "volume_desc";
}): Promise<CoinMarket[]> {
  const raw = await cgGet(
    "/coins/markets",
    {
      vs_currency: "usd",
      ids: opts.ids?.join(","),
      category: opts.category,
      order: opts.order ?? "market_cap_desc",
      per_page: opts.perPage ?? 100,
      page: opts.page ?? 1,
      sparkline: opts.sparkline ?? false,
      price_change_percentage: "24h,7d,30d",
    },
    opts.ttl ?? 120,
  );
  return z.array(CoinMarketSchema).parse(raw);
}

export const MarketChartSchema = z.object({
  prices: z.array(pair),
  market_caps: z.array(pair),
  total_volumes: z.array(pair),
});
/** /coins/{id}/market_chart. days=1 → 5-minute points, 2–90 → hourly, >90 → daily. */
export async function getCoinChart(id: string, days: number) {
  return MarketChartSchema.parse(
    await cgGet(`/coins/${id}/market_chart`, { vs_currency: "usd", days }, days <= 1 ? 300 : 1800),
  );
}

const MoverRowSchema = z
  .object({
    id: z.string(),
    symbol: z.string(),
    name: z.string(),
    image: z.string().nullish(),
    market_cap_rank: z.number().nullable(),
    usd: z.number(),
    usd_24h_vol: z.number().nullable(),
  })
  .catchall(z.unknown());
export const GainersLosersSchema = z.object({ top_gainers: z.array(MoverRowSchema), top_losers: z.array(MoverRowSchema) });

export interface MoverRow {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  rank: number | null;
  price: number;
  volume24h: number | null;
  changePct: number;
}

/**
 * Top 30 gainers and losers among the top 1000 coins. The change field is named
 * per duration (usd_24h_change / usd_7d_change / usd_30d_change), normalised here.
 */
export async function getGainersLosers(duration: "24h" | "7d" | "30d") {
  const raw = GainersLosersSchema.parse(
    await cgGet("/coins/top_gainers_losers", { vs_currency: "usd", duration, top_coins: 1000 }, 300),
  );
  const field = `usd_${duration}_change`;
  const norm = (r: z.infer<typeof MoverRowSchema>): MoverRow | null => {
    const change = r[field];
    if (typeof change !== "number" || !Number.isFinite(change)) return null;
    return { id: r.id, symbol: r.symbol, name: r.name, image: r.image ?? null, rank: r.market_cap_rank, price: r.usd, volume24h: r.usd_24h_vol, changePct: change };
  };
  return {
    gainers: raw.top_gainers.map(norm).filter((x): x is MoverRow => x !== null),
    losers: raw.top_losers.map(norm).filter((x): x is MoverRow => x !== null),
  };
}

export const NewCoinsSchema = z.array(
  z.object({ id: z.string(), symbol: z.string(), name: z.string(), activated_at: z.number() }),
);
export async function getNewCoins() {
  return NewCoinsSchema.parse(await cgGet("/coins/list/new", {}, 600));
}

// ---------------------------------------------------------------- categories & trending

export const CategorySchema = z.object({
  id: z.string(),
  name: z.string(),
  market_cap: z.number().nullable(),
  market_cap_change_24h: z.number().nullable(),
  volume_24h: z.number().nullable(),
  top_3_coins: z.array(z.string()).optional(),
});
export async function getCategories() {
  return z.array(CategorySchema).parse(await cgGet("/coins/categories", { order: "market_cap_desc" }, 600));
}

export const TrendingSchema = z.object({
  coins: z.array(
    z.object({
      item: z.object({
        id: z.string(),
        name: z.string(),
        symbol: z.string(),
        market_cap_rank: z.number().nullable(),
        small: z.string().nullish(),
        score: z.number(),
        data: z
          .object({
            price: z.number().nullish(),
            price_change_percentage_24h: z.record(z.string(), z.number()).nullish(),
            market_cap: z.string().nullish(),
            total_volume: z.string().nullish(),
          })
          .nullish(),
      }),
    }),
  ),
  categories: z.array(
    z.object({
      id: z.number(),
      name: z.string(),
      slug: z.string(),
      market_cap_1h_change: z.number().nullish(),
      coins_count: z.union([z.string(), z.number()]).nullish(),
      data: z
        .object({
          market_cap: z.number().nullish(),
          total_volume: z.number().nullish(),
          market_cap_change_percentage_24h: z.record(z.string(), z.number()).nullish(),
        })
        .nullish(),
    }),
  ),
});
export async function getTrending() {
  return TrendingSchema.parse(await cgGet("/search/trending", {}, 600));
}

// ---------------------------------------------------------------- derivatives

export const UnderlyingSchema = z.object({
  id: z.string(),
  symbol: z.string(),
  name: z.string(),
  underlying_type: z.string(),
  current_price: z.number().nullable(),
  price_change_percentage_24h: z.number().nullable(),
  open_interest: z.number().nullable(),
  open_interest_change_percentage_1h: z.number().nullable().optional(),
  open_interest_change_percentage_24h: z.number().nullable(),
  funding_rate: z.number().nullable(),
  total_volume: z.number().nullable(),
});
export type Underlying = z.infer<typeof UnderlyingSchema>;
export async function getDerivativeUnderlyings(perPage = 25) {
  return z
    .array(UnderlyingSchema)
    .parse(await cgGet("/derivatives/underlyings", { per_page: perPage, order: "open_interest_desc", underlying_type: "coin" }, 300));
}

// ---------------------------------------------------------------- news & insights

export const InsightsSchema = z.array(
  z.object({ title: z.string(), description: z.string(), related_coin_ids: z.array(z.string()), posted_at: z.string() }),
);
export async function getInsights() {
  return InsightsSchema.parse(await cgGet("/insights", {}, 600));
}

export const NewsSchema = z.array(
  z.object({
    title: z.string(),
    url: z.string(),
    image: z.string().nullish(),
    author: z.string().nullish(),
    posted_at: z.string(),
    source_name: z.string().nullish(),
    related_coin_ids: z.array(z.string()).nullish(),
  }),
);
export async function getNews() {
  return NewsSchema.parse(await cgGet("/news", {}, 600));
}

// ---------------------------------------------------------------- real-world assets

export const RwaMarketSchema = z.object({
  id: z.string(),
  symbol: z.string(),
  name: z.string(),
  asset_type: z.string(),
  image: z.string().nullish(),
  tokenized_market_data: z.object({
    current_price: z.number().nullable(),
    market_cap: z.number().nullable(),
    price_change_percentage_24h: z.number().nullable(),
  }),
});
export async function getRwaMarkets(perPage = 50) {
  return z.array(RwaMarketSchema).parse(await cgGet("/rwas/markets", { per_page: perPage }, 600));
}

export const RwaChartSchema = z.object({ tokenized_prices: z.array(pair) });
/** Tokenized price history of a stock, ETF or commodity. Tokenized markets trade 24/7. */
export async function getRwaChart(id: string, days: number) {
  return RwaChartSchema.parse(
    await cgGet(`/rwas/${id}/market_chart`, { vs_currency: "usd", days }, days <= 1 ? 300 : 1800),
  ).tokenized_prices;
}

// ---------------------------------------------------------------- treasuries

export const TreasurySchema = z.object({
  total_holdings: z.number(),
  total_value_usd: z.number(),
  market_cap_dominance: z.number(),
  companies: z.array(
    z.object({
      name: z.string(),
      symbol: z.string().nullish(),
      country: z.string().nullish(),
      total_holdings: z.number(),
      total_entry_value_usd: z.number().nullish(),
      total_current_value_usd: z.number(),
      percentage_of_total_supply: z.number().nullish(),
    }),
  ),
});
export async function getPublicTreasury(coin: "bitcoin" | "ethereum" | "solana") {
  return TreasurySchema.parse(await cgGet(`/companies/public_treasury/${coin}`, {}, 3600));
}

// ---------------------------------------------------------------- treasury entities & transactions

export const EntitySchema = z.object({
  id: z.string(),
  symbol: z.string().nullish(),
  name: z.string(),
  country: z.string().nullish(),
});
export type Entity = z.infer<typeof EntitySchema>;

/** Every company and government CoinGecko tracks holdings for (max 250 per page). */
export async function getEntities(): Promise<Entity[]> {
  const out: Entity[] = [];
  for (const entity_type of ["company", "government"] as const) {
    for (let page = 1; page <= 10; page++) {
      const batch = z.array(EntitySchema).parse(await cgGet("/entities/list", { entity_type, per_page: 250, page }, 24 * 3600));
      out.push(...batch);
      if (batch.length < 250) break;
    }
  }
  return out;
}

export const TreasuryTxSchema = z.object({
  transactions: z.array(
    z.object({
      date: z.number(),
      source_url: z.string().nullish(),
      coin_id: z.string(),
      type: z.string(),
      holding_net_change: z.number(),
      transaction_value_usd: z.number().nullish(),
      holding_balance: z.number().nullish(),
      average_entry_value_usd: z.number().nullish(),
    }),
  ),
});
export type TreasuryTx = z.infer<typeof TreasuryTxSchema>["transactions"][number];

/** A holder's disclosed buys and sells of one coin, newest first. */
export async function getTreasuryTransactions(entityId: string, coinId: string): Promise<TreasuryTx[]> {
  return TreasuryTxSchema.parse(
    await cgGet(`/public_treasury/${entityId}/transaction_history`, { coin_ids: coinId, per_page: 100, order: "date_desc" }, 6 * 3600),
  ).transactions;
}
