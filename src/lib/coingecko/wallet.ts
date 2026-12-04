import { z } from "zod";
import { cgGet } from "./client";

export const EVM_NETWORKS = ["eth", "base", "arbitrum", "optimism", "polygon_pos", "bsc", "avax"] as const;
export type WalletKind = "solana" | "evm";
export const networksFor = (kind: WalletKind) => (kind === "solana" ? "solana" : EVM_NETWORKS.join(","));

const num = z.union([z.string(), z.number(), z.null()]).transform((v) => (v === null ? NaN : Number(v)));

export const WalletBalancesSchema = z.object({
  data: z.object({
    attributes: z.object({
      wallet_address: z.string(),
      total_value_usd: num,
      total_holdings: z.number(),
      balances: z.array(
        z.object({
          network: z.string(),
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
export type WalletBalance = z.infer<typeof WalletBalancesSchema>["data"]["attributes"]["balances"][number];

export async function getWalletBalances(address: string, kind: WalletKind) {
  return WalletBalancesSchema.parse(
    await cgGet(`/onchain/wallets/${address}/balances`, { networks: networksFor(kind), sort: "value_usd_desc", value_usd_min: 1, per_page: 50 }, 300),
  ).data.attributes;
}

export const WalletPnlSchema = z.object({
  data: z.object({
    attributes: z.object({
      total_realized_pnl_usd: num,
      total_unrealized_pnl_usd: num,
      total_tokens: z.number(),
      token_stats: z.array(
        z.object({
          network: z.string(),
          address: z.string(),
          name: z.string().nullish(),
          symbol: z.string().nullish(),
          realized_pnl_usd: num,
          unrealized_pnl_usd: num,
          average_buy_price_usd: num.optional(),
          total_buy_usd: num.optional(),
          total_sell_usd: num.optional(),
          total_buy_count: z.number().nullish(),
          total_sell_count: z.number().nullish(),
        }),
      ),
    }),
  }),
});

export async function getWalletPnl(address: string, kind: WalletKind) {
  return WalletPnlSchema.parse(
    await cgGet(`/onchain/wallets/${address}/pnl`, { networks: networksFor(kind), sort: "unrealized_pnl_usd_desc", per_page: 25 }, 600),
  ).data.attributes;
}

const yesNo = z.enum(["yes", "no", "unknown"]).nullish().catch(null);
const finiteOrNull = z
  .union([z.string(), z.number(), z.null()])
  .optional()
  .transform((v) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v)));

export const TokenInfoSchema = z.object({
  data: z.object({
    attributes: z.object({
      symbol: z.string().nullish(),
      name: z.string().nullish(),
      coingecko_coin_id: z.string().nullish(),
      is_honeypot: yesNo,
      freeze_authority: yesNo,
      mint_authority: yesNo,
      gt_score: z.number().nullish(),
      gt_verified: z.boolean().nullish(),
      developer_holding_percentage: finiteOrNull,
      holders: z
        .object({ count: z.number().nullish(), distribution_percentage: z.object({ top_10: finiteOrNull }).partial().nullish() })
        .nullish()
        .catch(null),
    }),
  }),
});
export type TokenInfo = z.infer<typeof TokenInfoSchema>["data"]["attributes"];

export async function getTokenInfo(network: string, address: string): Promise<TokenInfo> {
  return TokenInfoSchema.parse(await cgGet(`/onchain/networks/${network}/tokens/${address}/info`, {}, 3600)).data.attributes;
}
