import { holdersChart, poolsMegafilter, type Pool } from "../coingecko/endpoints";
import { upsertEvent } from "../events";
import { DEFAULT_NEW_POOL_CONFIG, scoreNewPools } from "../score/newPool";
import { isExcludedBase } from "./util";

export const NEW_POOL_STORE_MIN_SCORE = 90;
const MAX_PAGES = 10;

export interface NewPoolEventData extends Record<string, unknown> {
  poolAddress: string;
  poolName: string;
  dex: string | null;
  tokenAddress: string;
  tokenName: string;
  priceUsd: number;
  reserveUsd: number;
  fdvUsd: number;
  volumeH6: number;
  uniqueTradersH6: number;
  buysH6: number;
  sellsH6: number;
  priceChangeH6: number;
  createdAt: string;
  cohortSize: number;
  /** Holder count over time, if CoinGecko has it for this token. */
  holders: { t: number; holders: number }[];
}

/**
 * Cohort: every Solana pool created in the last 48h with ≥ $20k liquidity
 * (megafilter sorted by creation time, up to 10 pages). One pool per base token.
 */
export async function ingestNewPools(now = new Date()) {
  const cfg = DEFAULT_NEW_POOL_CONFIG;
  const all: Pool[] = [];
  for (let page = 1; page <= MAX_PAGES; page++) {
    const batch = await poolsMegafilter({
      sort: "pool_created_at_desc",
      page,
      reserveMin: cfg.minLiquidityUsd,
      createdHourMax: cfg.maxAgeHours,
    });
    all.push(...batch);
    if (batch.length < 20) break;
  }
  const byToken = new Map<string, Pool>();
  for (const p of all) {
    if (isExcludedBase(p.baseToken) || !p.createdAt) continue;
    const prev = byToken.get(p.baseToken.address);
    if (!prev || p.reserveUsd > prev.reserveUsd) byToken.set(p.baseToken.address, p);
  }
  const pools = [...byToken.values()];
  const scores = scoreNewPools(
    pools.map((p) => ({
      id: p.id,
      reserveUsd: p.reserveUsd,
      volumeH6: p.volume.h6,
      uniqueTradersH6: p.tx.h6.unique_traders ?? (p.tx.h6.buyers ?? 0) + (p.tx.h6.sellers ?? 0),
      buysH6: p.tx.h6.buys,
      sellsH6: p.tx.h6.sells,
      createdAt: p.createdAt!,
    })),
    now,
    cfg,
  );

  let stored = 0;
  for (const p of pools) {
    const res = scores.get(p.id);
    if (!res?.eligible || !res.components || res.score < NEW_POOL_STORE_MIN_SCORE) continue;
    let holders: NewPoolEventData["holders"] = [];
    try {
      holders = await holdersChart(p.baseToken.address, 7);
    } catch {
      // holder history is not available for every new token
    }
    const c = res.components;
    const data: NewPoolEventData = {
      poolAddress: p.address,
      poolName: p.name,
      dex: p.dex?.name ?? null,
      tokenAddress: p.baseToken.address,
      tokenName: p.baseToken.name,
      priceUsd: p.priceUsd,
      reserveUsd: p.reserveUsd,
      fdvUsd: p.fdvUsd,
      volumeH6: p.volume.h6,
      uniqueTradersH6: c.traders.value,
      buysH6: p.tx.h6.buys,
      sellsH6: p.tx.h6.sells,
      priceChangeH6: p.priceChange.h6,
      createdAt: p.createdAt!.toISOString(),
      cohortSize: c.cohortSize,
      holders,
    };
    await upsertEvent({
      id: `new_pool:${p.baseToken.address}`,
      kind: "new_pool",
      subjectId: p.baseToken.address,
      title: p.baseToken.name,
      symbol: p.baseToken.symbol,
      imageUrl: p.baseToken.imageUrl,
      score: res.score,
      surprise: res.surprise,
      direction: p.priceChange.h6 >= 0 ? "up" : "down",
      reasons: res.reasons,
      components: c,
      data,
      detectedAt: now.getTime(),
      windowStart: Math.floor(p.createdAt!.getTime() / 1000),
    });
    stored++;
  }
  const eligible = [...scores.values()].filter((s) => s.eligible).length;
  return { fetched: all.length, uniqueTokens: pools.length, cohort: eligible, stored };
}
