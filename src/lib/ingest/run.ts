import { stats } from "../coingecko/client";
import { db, migrate } from "../db";
import { refreshMarket } from "../market";
import { ingestMovers } from "./movers";
import { ingestNarratives } from "./narratives";
import { ingestNewPools } from "./newPools";
import { getFlows } from "../market/data/flows";
import { getTradfi } from "../market/data/sections";
import { getWhaleWatch } from "../market/data/whales";

export type IngestJob = "market" | "movers" | "new_pools" | "narratives";
export const ALL_JOBS: IngestJob[] = ["market", "movers", "new_pools", "narratives"];

/** Runs the selected ingest jobs, isolating failures, and records the run. */
export async function runIngest(jobs: IngestJob[] = ALL_JOBS) {
  await migrate();
  const started = Date.now();
  const calls0 = stats.calls;
  const hits0 = stats.cacheHits;
  const now = new Date();
  const summary: Record<string, unknown> = {};
  const fns: Record<IngestJob, () => Promise<unknown>> = {
    movers: () => ingestMovers(now),
    new_pools: () => ingestNewPools(now),
    narratives: () => ingestNarratives(now),
    // Keeps the expensive Today views (money flows ~120 calls, TradFi comparison) warm,
    // so no visitor waits for a cold computation. Each refreshes only once its cache expires.
    market: async () => {
      const [flows, tradfi, whales] = await Promise.all([getFlows(), getTradfi(), getWhaleWatch()]);
      return { flowsGeneratedAt: new Date(flows.generatedAt).toISOString(), buckets: flows.buckets.length, tradfiAssets: tradfi.length, whaleTokens: whales?.rows.length ?? 0 };
    },
  };
  try {
    await refreshMarket();
  } catch (e) {
    summary.market = { ok: false, error: e instanceof Error ? e.message : String(e) };
  }
  for (const job of jobs) {
    const t = Date.now();
    try {
      summary[job] = { ok: true, ms: Date.now() - t, ...(await fns[job]()) as object };
      (summary[job] as { ms: number }).ms = Date.now() - t;
    } catch (e) {
      summary[job] = { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  }
  const result = {
    startedAt: new Date(started).toISOString(),
    ms: Date.now() - started,
    apiCalls: stats.calls - calls0,
    cacheHits: stats.cacheHits - hits0,
    jobs: summary,
  };
  await db().execute({
    sql: "INSERT INTO ingest_runs (started_at, finished_at, api_calls, cache_hits, summary) VALUES (?, ?, ?, ?, ?)",
    args: [started, Date.now(), result.apiCalls, result.cacheHits, JSON.stringify(summary)],
  });
  return result;
}
