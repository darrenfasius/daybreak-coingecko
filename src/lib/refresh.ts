import { pruneApiCache, stats } from "./coingecko/client";
import { getFlows } from "./market/data/flows";
import { getTradfi } from "./market/data/sections";
import { getSolanaScreen } from "./market/data/solana-screen";
import { getWhaleWatch } from "./market/data/whales";
import { pruneRateLimits } from "./rate-limit";

const FRESH = { fresh: true } as const;

type Outcome = { ok: true; ms: number; detail: Record<string, unknown> } | { ok: false; ms: number; error: string };

async function timed(fn: () => Promise<Record<string, unknown>>): Promise<Outcome> {
  const t = Date.now();
  try {
    const detail = await fn();
    return { ok: true, ms: Date.now() - t, detail };
  } catch (e) {
    return { ok: false, ms: Date.now() - t, error: e instanceof Error ? e.message : String(e) };
  }
}

export async function refreshCaches() {
  const started = Date.now();
  const calls0 = stats.calls;
  const hits0 = stats.cacheHits;
  const [flows, narratives, tradfi, whales, solana] = await Promise.all([
    timed(async () => {
      const f = await getFlows("main", FRESH);
      return { generatedAt: new Date(f.generatedAt).toISOString(), groups: f.buckets.length };
    }),
    timed(async () => {
      const f = await getFlows("top20", FRESH);
      return { generatedAt: new Date(f.generatedAt).toISOString(), groups: f.buckets.length };
    }),
    timed(async () => ({ assets: (await getTradfi(FRESH)).length })),
    timed(async () => ({ tokens: (await getWhaleWatch(FRESH))?.rows.length ?? 0 })),
    timed(async () => {
      const s = await getSolanaScreen(FRESH);
      return { fresh: s.fresh?.tokens.length ?? 0, trending: s.trending?.tokens.length ?? 0 };
    }),
  ]);
  const [prunedCacheRows] = await Promise.all([pruneApiCache(), pruneRateLimits()]);
  return {
    startedAt: new Date(started).toISOString(),
    ms: Date.now() - started,
    apiCalls: stats.calls - calls0,
    cacheHits: stats.cacheHits - hits0,
    prunedCacheRows,
    views: { flows, narratives, tradfi, whales, solana },
  };
}
