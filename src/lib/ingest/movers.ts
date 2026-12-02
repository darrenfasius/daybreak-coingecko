import { db, migrate } from "../db";
import { poolsMegafilter, tokenOhlcv, tokensMulti, trendingPools, type Pool } from "../coingecko/endpoints";
import { upsertEvent } from "../events";
import { DEFAULT_MOVER_CONFIG, scoreMover, type LiquidityPoint } from "../score/mover";
import { isExcludedBase, mapLimit } from "./util";

export const MOVER_STORE_MIN_SCORE = 50;

export interface MoverEventData extends Record<string, unknown> {
  tokenAddress: string;
  tokenName: string;
  coingeckoId: string | null;
  /** Deepest pool we saw for this token (for links). */
  poolAddress: string;
  dex: string | null;
  priceUsd: number;
  changePct: number;
  windowHours: number;
  volumeWindow: number;
  volumeTypical: number;
  /** Liquidity summed across all the token's pools. */
  reserveUsd: number;
  fdvUsd: number;
  marketCapUsd: number;
  /** Last 48 hourly closes, oldest first. */
  sparkline: { t: number; c: number }[];
  /** Volume per block (current block last), for the bar chart. */
  volumeBlocks: number[];
}

/**
 * Candidates: Solana tokens behind the most active pools — megafilter by 24h volume
 * (≥ $50k liquidity, ≥ 72h old, 5 pages), megafilter 6h trending, and the 1h/24h
 * trending lists. Each token is then scored on token-level OHLCV (all its pools)
 * and its total liquidity across pools.
 */
export async function ingestMovers(now = new Date()) {
  await migrate();
  const cfg = DEFAULT_MOVER_CONFIG;
  const lists = await mapLimit(
    [
      ...[1, 2, 3, 4, 5].map(
        (page) => () =>
          poolsMegafilter({ sort: "h24_volume_usd_desc", page, reserveMin: cfg.minLiquidityUsd, createdHourMin: cfg.minPoolAgeHours }),
      ),
      ...[1, 2].map(
        (page) => () =>
          poolsMegafilter({ sort: "h6_trending", page, reserveMin: cfg.minLiquidityUsd, createdHourMin: cfg.minPoolAgeHours }),
      ),
      () => trendingPools("1h"),
      () => trendingPools("24h"),
    ],
    4,
    (f) => f(),
  );
  const pools = lists.flatMap((r) => (r.status === "fulfilled" ? r.value : []));
  const deepestPool = new Map<string, Pool>();
  for (const p of pools) {
    if (isExcludedBase(p.baseToken)) continue;
    const prev = deepestPool.get(p.baseToken.address);
    if (!prev || p.reserveUsd > prev.reserveUsd) deepestPool.set(p.baseToken.address, p);
  }
  const tokens = await tokensMulti([...deepestPool.keys()]);
  await saveSnapshots(tokens, now);

  const results = await mapLimit(tokens, 8, async (token) => {
    const pool = deepestPool.get(token.address)!;
    const candles = await tokenOhlcv(token.address, { timeframe: "hour", limit: 200 });
    const res = scoreMover(
      {
        candles,
        reserveUsd: token.totalReserveUsd,
        poolCreatedAt: pool.createdAt ?? new Date(0),
        now,
        liquidityHistory: await liquidityHistory(token.address),
      },
      cfg,
    );
    return { token, pool, candles, res };
  });

  let stored = 0;
  const gated: Record<string, number> = {};
  for (const r of results) {
    if (r.status === "rejected") continue;
    const { token, pool, candles, res } = r.value;
    if (!res.eligible) {
      const k = res.gate!.split(" ").slice(0, 2).join(" ");
      gated[k] = (gated[k] ?? 0) + 1;
      continue;
    }
    if (res.score < MOVER_STORE_MIN_SCORE) continue;
    const c = res.components;
    const nowSec = Math.floor(now.getTime() / 1000);
    const completed = candles.filter((x) => x.t + 3600 <= nowSec);
    const windowStart = completed[completed.length - 1].t - (c.blockHours - 1) * 3600;
    const volumeBlocks: number[] = [];
    for (let b = 11; b >= 0; b--) {
      const end = completed.length - b * c.blockHours;
      volumeBlocks.push(completed.slice(Math.max(0, end - c.blockHours), end).reduce((a, x) => a + x.v, 0));
    }
    const data: MoverEventData = {
      tokenAddress: token.address,
      tokenName: token.name,
      coingeckoId: token.coingeckoId,
      poolAddress: pool.address,
      dex: pool.dex?.name ?? null,
      priceUsd: token.priceUsd,
      changePct: c.price!.changePct,
      windowHours: c.blockHours,
      volumeWindow: c.volume!.current,
      volumeTypical: c.volume!.baselineMean,
      reserveUsd: token.totalReserveUsd,
      fdvUsd: token.fdvUsd,
      marketCapUsd: token.marketCapUsd,
      sparkline: completed.slice(-48).map((x) => ({ t: x.t, c: x.c })),
      volumeBlocks,
    };
    await upsertEvent({
      id: `mover:${token.address}:${windowStart}`,
      kind: "mover",
      subjectId: token.address,
      title: token.name,
      symbol: token.symbol,
      imageUrl: token.imageUrl ?? pool.baseToken.imageUrl,
      score: res.score,
      surprise: res.surprise,
      direction: c.direction,
      reasons: res.reasons,
      components: c,
      data,
      detectedAt: now.getTime(),
      windowStart,
    });
    stored++;
  }
  return {
    candidates: tokens.length,
    scored: results.filter((r) => r.status === "fulfilled").length,
    failed: results.filter((r) => r.status === "rejected").length,
    gated,
    stored,
  };
}

async function saveSnapshots(tokens: Awaited<ReturnType<typeof tokensMulti>>, now: Date) {
  if (tokens.length === 0) return;
  const ts = Math.floor(now.getTime() / 1000);
  await db().batch(
    tokens.map((t) => ({
      sql: `INSERT OR REPLACE INTO liquidity_snapshots (subject, ts, reserve_usd, price_usd, fdv_usd, volume_h24) VALUES (?, ?, ?, ?, ?, ?)`,
      args: [t.address, ts, t.totalReserveUsd, t.priceUsd, Number.isFinite(t.fdvUsd) ? t.fdvUsd : null, Number.isFinite(t.volumeH24) ? t.volumeH24 : null],
    })),
    "write",
  );
}

async function liquidityHistory(subject: string): Promise<LiquidityPoint[]> {
  const since = Math.floor(Date.now() / 1000) - 14 * 86400;
  const r = await db().execute({
    sql: "SELECT ts, reserve_usd FROM liquidity_snapshots WHERE subject = ? AND ts >= ? ORDER BY ts",
    args: [subject, since],
  });
  return r.rows.map((x) => ({ t: Number(x.ts), reserveUsd: Number(x.reserve_usd) }));
}
