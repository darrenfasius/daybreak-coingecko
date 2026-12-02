import { coinMarkets } from "./coingecko/endpoints";
import { db, migrate } from "./db";

export interface MarketSnapshot {
  sol: { priceUsd: number; change24h: number | null; marketCapUsd: number | null; volume24hUsd: number | null };
  updatedAt: number;
}

/** Fetches SOL market data from CoinGecko and stores it for the masthead. */
export async function refreshMarket(): Promise<MarketSnapshot> {
  const [sol] = await coinMarkets(["solana"]);
  const snap: MarketSnapshot = {
    sol: {
      priceUsd: sol.current_price ?? NaN,
      change24h: sol.price_change_percentage_24h,
      marketCapUsd: sol.market_cap,
      volume24hUsd: sol.total_volume,
    },
    updatedAt: Date.now(),
  };
  await migrate();
  await db().execute({
    sql: "INSERT INTO kv (key, value, updated_at) VALUES ('market', ?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at",
    args: [JSON.stringify(snap), snap.updatedAt],
  });
  return snap;
}

export async function getMarket(): Promise<MarketSnapshot | null> {
  await migrate();
  const r = await db().execute("SELECT value FROM kv WHERE key = 'market'");
  return r.rows[0] ? JSON.parse(String(r.rows[0].value)) : null;
}

export interface RunStats {
  finishedAt: number | null;
  /** Latest successful summary per ingest job (runs may include only some jobs). */
  jobs: Record<string, Record<string, unknown>>;
}

export async function getRunStats(): Promise<RunStats> {
  await migrate();
  const r = await db().execute("SELECT finished_at, summary FROM ingest_runs WHERE finished_at IS NOT NULL ORDER BY id DESC LIMIT 30");
  const jobs: RunStats["jobs"] = {};
  for (const row of r.rows) {
    const summary = JSON.parse(String(row.summary)) as Record<string, Record<string, unknown>>;
    for (const [job, v] of Object.entries(summary)) if (v?.ok && !jobs[job]) jobs[job] = v;
  }
  return { finishedAt: r.rows[0] ? Number(r.rows[0].finished_at) : null, jobs };
}
