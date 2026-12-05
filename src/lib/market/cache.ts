import "server-only";
import { db, migrate } from "../db";

const inflight = new Map<string, Promise<unknown>>();

export interface CacheOptions {
  /** Recompute and store even when the cached value is still fresh (used by the scheduled refresh). */
  fresh?: boolean;
}

export async function cachedJson<T>(key: string, ttlSeconds: number, compute: () => Promise<T>, { fresh = false }: CacheOptions = {}): Promise<T> {
  await migrate();
  if (!fresh) {
    const r = await db().execute({ sql: "SELECT value, updated_at FROM kv WHERE key = ?", args: [key] });
    const row = r.rows[0];
    if (row && Date.now() - Number(row.updated_at) < ttlSeconds * 1000) return JSON.parse(String(row.value)) as T;
  }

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
