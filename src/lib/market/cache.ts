import "server-only";
import { db, migrate } from "../db";

/**
 * Caches a computed, JSON-serialisable result in the database for `ttlSeconds`.
 * Used for derived views that need many API calls (money flows, TradFi comparison),
 * so a page view reads one row instead of recomputing. Concurrent callers share one computation.
 */
const inflight = new Map<string, Promise<unknown>>();

export async function cachedJson<T>(key: string, ttlSeconds: number, compute: () => Promise<T>): Promise<T> {
  await migrate();
  const r = await db().execute({ sql: "SELECT value, updated_at FROM kv WHERE key = ?", args: [key] });
  const row = r.rows[0];
  if (row && Date.now() - Number(row.updated_at) < ttlSeconds * 1000) return JSON.parse(String(row.value)) as T;

  const running = inflight.get(key);
  if (running) return running as Promise<T>;
  const p = (async () => {
    const value = await compute();
    await db().execute({
      sql: `INSERT INTO kv (key, value, updated_at) VALUES (?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`,
      args: [key, JSON.stringify(value), Date.now()],
    });
    return value;
  })().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}
