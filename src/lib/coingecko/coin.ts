import { z } from "zod";
import { cgGet } from "./client";

/** Per-coin endpoints for the coin page. */

const num = z.union([z.string(), z.number(), z.null()]).transform((v) => (v === null ? NaN : Number(v)));
const usd = z.object({ usd: z.number().nullish() }).partial().nullish();

export const SearchSchema = z.object({
  coins: z.array(z.object({ id: z.string(), name: z.string(), symbol: z.string(), market_cap_rank: z.number().nullable(), thumb: z.string().nullish(), large: z.string().nullish() })),
});
export type SearchCoin = z.infer<typeof SearchSchema>["coins"][number];

export async function searchCoins(query: string): Promise<SearchCoin[]> {
  return SearchSchema.parse(await cgGet("/search", { query }, 600)).coins;
}

export const CoinDetailSchema = z.object({
  id: z.string(),
  symbol: z.string(),
  name: z.string(),
  asset_platform_id: z.string().nullable(),
  detail_platforms: z.record(z.string(), z.object({ contract_address: z.string().nullish(), geckoterminal_url: z.string().nullish() }).nullish()).nullish(),
  categories: z.array(z.string().nullable()).nullish(),
  description: z.object({ en: z.string().nullish() }).nullish(),
  links: z.object({ homepage: z.array(z.string()).nullish(), twitter_screen_name: z.string().nullish() }).partial().nullish(),
  image: z.object({ large: z.string().nullish(), small: z.string().nullish() }).nullish(),
  market_cap_rank: z.number().nullable().optional(),
  watchlist_portfolio_users: z.number().nullish(),
  market_data: z.object({
    current_price: usd,
    market_cap: usd,
    fully_diluted_valuation: usd,
    total_volume: usd,
    ath: usd,
    ath_change_percentage: usd,
    ath_date: z.object({ usd: z.string().nullish() }).partial().nullish(),
    price_change_percentage_24h: z.number().nullish(),
    price_change_percentage_7d: z.number().nullish(),
    price_change_percentage_30d: z.number().nullish(),
    price_change_percentage_1y: z.number().nullish(),
    circulating_supply: z.number().nullish(),
    total_supply: z.number().nullish(),
    max_supply: z.number().nullish(),
  }),
});
export type CoinDetail = z.infer<typeof CoinDetailSchema>;

export async function getCoinDetail(id: string): Promise<CoinDetail> {
  return CoinDetailSchema.parse(
    await cgGet(`/coins/${encodeURIComponent(id)}`, { localization: false, tickers: false, community_data: false, developer_data: false, market_data: true }, 300),
  );
}

export const InsightsSchema = z.array(z.object({ title: z.string(), description: z.string(), related_coin_ids: z.array(z.string()), posted_at: z.string() }));
export async function getCoinInsights(id: string) {
  return InsightsSchema.parse(await cgGet("/insights", { coin_id: id, per_page: 10 }, 900));
}

export const NewsSchema = z.array(
  z.object({ title: z.string(), url: z.string(), image: z.string().nullish(), source_name: z.string().nullish(), posted_at: z.string(), related_coin_ids: z.array(z.string()).nullish() }),
);
export async function getCoinNews(id: string) {
  return NewsSchema.parse(await cgGet("/news", { coin_id: id }, 900));
}

export const TopHoldersSchema = z.object({
  data: z.object({
    attributes: z.object({
      last_updated_at: z.string().nullish(),
      holders: z.array(z.object({ rank: z.number(), address: z.string(), label: z.string().nullish(), amount: num, percentage: num, value: num })),
    }),
  }),
});
export async function getTopHolders(network: string, token: string, count = 10) {
  return TopHoldersSchema.parse(await cgGet(`/onchain/networks/${network}/tokens/${token}/top_holders`, { holders: count }, 3600)).data.attributes;
}

export const HoldersChartSchema = z.object({
  data: z.object({ attributes: z.object({ token_holders_list: z.array(z.tuple([z.string(), z.number()])) }) }),
});
export async function getHoldersChart(network: string, token: string, days: 7 | 30 | 365) {
  return HoldersChartSchema.parse(await cgGet(`/onchain/networks/${network}/tokens/${token}/holders_chart`, { days }, 3600)).data.attributes.token_holders_list.map(
    ([t, n]) => ({ t: Date.parse(t), holders: n }),
  );
}

/**
 * On-chain network ID for a coin's contract, read from its GeckoTerminal URL
 * (https://www.geckoterminal.com/{network}/tokens/{address}), so no hand-kept mapping
 * between CoinGecko platform IDs and on-chain network IDs is needed.
 */
export function onchainToken(detail: Pick<CoinDetail, "asset_platform_id" | "detail_platforms">): { network: string; address: string } | null {
  const platforms = detail.detail_platforms ?? {};
  const order = [detail.asset_platform_id, "solana", ...Object.keys(platforms)].filter((x): x is string => !!x);
  for (const key of order) {
    const p = platforms[key];
    if (!p?.contract_address || !p.geckoterminal_url) continue;
    const m = /geckoterminal\.com\/([^/]+)\/tokens\//.exec(p.geckoterminal_url);
    if (m) return { network: m[1], address: p.contract_address };
  }
  return null;
}

export const UnderlyingOneSchema = z.array(
  z.object({
    id: z.string(),
    open_interest: z.number().nullable(),
    open_interest_change_percentage_24h: z.number().nullable(),
    funding_rate: z.number().nullable(),
    total_volume: z.number().nullable(),
  }),
);
/** Futures open interest for one coin, or null if it has no listed futures. */
export async function getCoinOpenInterest(id: string) {
  const rows = UnderlyingOneSchema.parse(await cgGet("/derivatives/underlyings", { coin_ids: id, underlying_type: "coin" }, 300));
  return rows.find((r) => r.id === id && (r.open_interest ?? 0) > 0) ?? null;
}

// ---------------------------------------------------------------- supply, traders, trades, pools

/**
 * GET /coins/{id}/supply_breakdown (Analyst+). Labelled non-circulating wallets exist only
 * for some coins (e.g. Hyperliquid, LayerZero); for most the list is empty.
 * `percentage_of_total_supply` is a percent (0–100).
 */
export const SupplyBreakdownSchema = z.object({
  supply_data: z.object({
    total_supply: z.number().nullish(),
    circulating_supply: z.number().nullish(),
    non_circulating_supply: z.number().nullish(),
    last_updated: z.string().nullish(),
  }),
  non_circulating_wallets: z.array(
    z.object({ address: z.string(), label: z.string().nullish(), balance: z.number(), percentage_of_total_supply: z.number(), anomaly: z.boolean().nullish() }),
  ),
});
export async function getSupplyBreakdown(id: string) {
  return SupplyBreakdownSchema.parse(await cgGet(`/coins/${encodeURIComponent(id)}/supply_breakdown`, {}, 3600));
}

const numOrNull = z.union([z.string(), z.number(), z.null()]).transform((v) => (v === null ? null : Number.isFinite(Number(v)) ? Number(v) : null));

/** GET /onchain/networks/{network}/tokens/{address}/top_traders (Analyst+). Lifetime figures per wallet. */
export const TopTradersSchema = z.object({
  data: z.object({
    attributes: z.object({
      traders: z.array(
        z.object({
          address: z.string(),
          name: z.string().nullish(),
          label: z.string().nullish(),
          type: z.string().nullish(),
          realized_pnl_usd: numOrNull,
          unrealized_pnl_usd: numOrNull,
          token_balance: numOrNull,
          average_buy_price_usd: numOrNull,
          average_sell_price_usd: numOrNull,
          total_buy_usd: numOrNull,
          total_sell_usd: numOrNull,
          explorer_url: z.string().nullish(),
        }),
      ),
    }),
  }),
});
export type TopTrader = z.infer<typeof TopTradersSchema>["data"]["attributes"]["traders"][number];
export async function getTopTraders(network: string, token: string, count = 20) {
  return TopTradersSchema.parse(
    await cgGet(`/onchain/networks/${network}/tokens/${token}/top_traders`, { traders: count, sort: "realized_pnl_usd_desc", include_address_label: true }, 3600),
  ).data.attributes.traders;
}

/** GET /onchain/networks/{network}/tokens/{address}/trades (Analyst+). Last 24 hours, up to 300 trades. */
export const TokenTradesSchema = z.object({
  data: z.array(
    z.object({
      attributes: z.object({
        tx_hash: z.string(),
        tx_from_address: z.string().nullish(),
        block_timestamp: z.string(),
        kind: z.enum(["buy", "sell"]),
        volume_in_usd: num,
        pool_dex: z.string().nullish(),
        is_anomalous: z.boolean().nullish(),
      }),
    }),
  ),
});
export type TokenTrade = z.infer<typeof TokenTradesSchema>["data"][number]["attributes"];
export async function getTokenTrades(network: string, token: string, minUsd: number) {
  return TokenTradesSchema.parse(await cgGet(`/onchain/networks/${network}/tokens/${token}/trades`, { trade_volume_in_usd_greater_than: minUsd }, 600)).data.map(
    (t) => t.attributes,
  );
}

/** GET /onchain/networks/{network}/tokens/{address}/pools. First page: up to 20 pools. */
export const TokenPoolsSchema = z.object({
  data: z.array(
    z.object({
      attributes: z.object({
        address: z.string(),
        name: z.string(),
        reserve_in_usd: numOrNull,
        volume_usd: z.object({ h24: numOrNull }).partial().nullish(),
      }),
      relationships: z.object({ dex: z.object({ data: z.object({ id: z.string() }) }) }).partial().nullish(),
    }),
  ),
});
export async function getTokenPools(network: string, token: string) {
  return TokenPoolsSchema.parse(await cgGet(`/onchain/networks/${network}/tokens/${token}/pools`, { page: 1 }, 900)).data.map((p) => ({
    address: p.attributes.address,
    name: p.attributes.name,
    dex: p.relationships?.dex?.data.id ?? null,
    liquidityUsd: p.attributes.reserve_in_usd,
    volume24hUsd: p.attributes.volume_usd?.h24 ?? null,
  }));
}
