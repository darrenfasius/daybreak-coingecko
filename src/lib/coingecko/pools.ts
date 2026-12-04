import { z } from "zod";
import { cgGet } from "./client";

const numOrNull = z
  .union([z.string(), z.number(), z.null()])
  .optional()
  .transform((v) => (v === null || v === undefined || !Number.isFinite(Number(v)) ? null : Number(v)));

const PoolsSchema = z.object({
  data: z.array(
    z.object({
      attributes: z.object({
        address: z.string(),
        name: z.string(),
        pool_created_at: z.string().nullish(),
        reserve_in_usd: numOrNull,
        fdv_usd: numOrNull,
        volume_usd: z.object({ h24: numOrNull }).partial().nullish(),
      }),
      relationships: z.object({
        base_token: z.object({ data: z.object({ id: z.string() }) }),
        dex: z.object({ data: z.object({ id: z.string() }) }).nullish(),
      }),
    }),
  ),
  included: z
    .array(
      z.object({
        id: z.string(),
        type: z.string(),
        attributes: z.object({ address: z.string(), name: z.string().nullish(), symbol: z.string().nullish(), image_url: z.string().nullish(), coingecko_coin_id: z.string().nullish() }),
      }),
    )
    .default([]),
});

export interface ScreenPool {
  poolAddress: string;
  poolName: string;
  dex: string | null;
  createdAt: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  fdvUsd: number | null;
  token: { address: string; name: string | null; symbol: string | null; image: string | null; coingeckoId: string | null };
}

export function parsePools(body: unknown): ScreenPool[] {
  const parsed = PoolsSchema.parse(body);
  const tokens = new Map(parsed.included.filter((i) => i.type === "token").map((i) => [i.id, i.attributes]));
  return parsed.data.map((p) => {
    const id = p.relationships.base_token.data.id;
    const t = tokens.get(id);
    const created = p.attributes.pool_created_at ? Date.parse(p.attributes.pool_created_at) : NaN;
    return {
      poolAddress: p.attributes.address,
      poolName: p.attributes.name,
      dex: p.relationships.dex?.data.id ?? null,
      createdAt: Number.isFinite(created) ? created : null,
      liquidityUsd: p.attributes.reserve_in_usd,
      volume24hUsd: p.attributes.volume_usd?.h24 ?? null,
      fdvUsd: p.attributes.fdv_usd,
      token: {
        address: t?.address ?? id.replace(/^solana_/, ""),
        name: t?.name ?? null,
        symbol: t?.symbol ?? null,
        image: t?.image_url && !t.image_url.includes("missing") ? t.image_url : null,
        coingeckoId: t?.coingecko_coin_id ?? null,
      },
    };
  });
}

export const NEW_POOL_FILTER = { maxAgeHours: 24, minLiquidityUsd: 10_000, minVolumeUsd: 100_000 } as const;

export async function getNewSolanaPools(): Promise<ScreenPool[]> {
  return parsePools(
    await cgGet(
      "/onchain/pools/megafilter",
      {
        networks: "solana",
        pool_created_hour_max: NEW_POOL_FILTER.maxAgeHours,
        reserve_in_usd_min: NEW_POOL_FILTER.minLiquidityUsd,
        h24_volume_usd_min: NEW_POOL_FILTER.minVolumeUsd,
        sort: "h24_volume_usd_desc",
        include: "base_token",
        page: 1,
      },
      600,
    ),
  );
}

export async function getTrendingSolanaPools(): Promise<ScreenPool[]> {
  return parsePools(await cgGet("/onchain/networks/solana/trending_pools", { include: "base_token", duration: "24h", page: 1 }, 600));
}
