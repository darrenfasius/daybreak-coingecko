import { db, migrate } from "../db";

/**
 * Thin CoinGecko REST client:
 * - Pro or Demo base URL/header from env (key never leaves the server)
 * - client-side rate limiter (default 400 req/min, under the 500 plan limit)
 * - retry with backoff on 429 / 5xx
 * - in-flight de-duplication
 * - persistent TTL cache in the database, so restarts and serverless cold starts
 *   don't re-spend API credits
 */

export class CoinGeckoError extends Error {
  constructor(
    message: string,
    public status: number,
    public path: string,
  ) {
    super(message);
  }
}

function config() {
  const key = process.env.COINGECKO_API_KEY?.trim();
  if (!key) throw new Error("COINGECKO_API_KEY is not set. Copy .env.example to .env.local and add your key.");
  const demo = (process.env.COINGECKO_PLAN || "pro").toLowerCase() === "demo";
  return {
    key,
    base: demo ? "https://api.coingecko.com/api/v3" : "https://pro-api.coingecko.com/api/v3",
    header: demo ? "x-cg-demo-api-key" : "x-cg-pro-api-key",
  };
}

// --- rate limiter (token bucket) ---
const RPM = Number(process.env.COINGECKO_RPM || 400);
let tokens = RPM;
let lastRefill = Date.now();
async function takeToken() {
  for (;;) {
    const now = Date.now();
    tokens = Math.min(RPM, tokens + ((now - lastRefill) / 60_000) * RPM);
    lastRefill = now;
    if (tokens >= 1) {
      tokens -= 1;
      return;
    }
    await sleep(Math.ceil(((1 - tokens) / RPM) * 60_000));
  }
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

// --- stats for ingest run reporting ---
export const stats = { calls: 0, cacheHits: 0 };

const inflight = new Map<string, Promise<unknown>>();

export type Query = Record<string, string | number | boolean | undefined | null>;

export function buildPath(path: string, query: Query = {}): string {
  const qs = Object.entries(query)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join("&");
  return qs ? `${path}?${qs}` : path;
}

/**
 * GET a CoinGecko endpoint. `ttlSeconds` controls the cache; 0 bypasses it.
 */
export async function cgGet<T = unknown>(path: string, query: Query = {}, ttlSeconds = 60): Promise<T> {
  const key = buildPath(path, query);
  const existing = inflight.get(key);
  if (existing) return existing as Promise<T>;
  const p = (async () => {
    if (ttlSeconds > 0) {
      const cached = await readCache(key);
      if (cached !== undefined) {
        stats.cacheHits++;
        return cached as T;
      }
    }
    const body = await fetchWithRetry(key);
    if (ttlSeconds > 0) await writeCache(key, body, ttlSeconds);
    return body as T;
  })().finally(() => inflight.delete(key));
  inflight.set(key, p);
  return p;
}

async function fetchWithRetry(pathAndQuery: string, attempt = 0): Promise<unknown> {
  const { key, base, header } = config();
  await takeToken();
  stats.calls++;
  const res = await fetch(base + pathAndQuery, {
    headers: { [header]: key, accept: "application/json" },
    cache: "no-store",
  });
  if (res.ok) return res.json();
  const retryable = res.status === 429 || res.status >= 500;
  if (retryable && attempt < 3) {
    const retryAfter = Number(res.headers.get("retry-after"));
    await sleep(Number.isFinite(retryAfter) && retryAfter > 0 ? retryAfter * 1000 : 1000 * 2 ** attempt);
    return fetchWithRetry(pathAndQuery, attempt + 1);
  }
  let message = `${res.status} ${res.statusText}`;
  try {
    const j = await res.json();
    message = j?.status?.error_message || j?.error || message;
  } catch {}
  throw new CoinGeckoError(`CoinGecko ${pathAndQuery.split("?")[0]}: ${message}`, res.status, pathAndQuery);
}

async function readCache(key: string): Promise<unknown | undefined> {
  try {
    await migrate();
    const r = await db().execute({
      sql: "SELECT body FROM api_cache WHERE key = ? AND expires_at > ?",
      args: [key, Date.now()],
    });
    return r.rows[0] ? JSON.parse(String(r.rows[0].body)) : undefined;
  } catch {
    return undefined;
  }
}

async function writeCache(key: string, body: unknown, ttlSeconds: number) {
  try {
    await migrate();
    const now = Date.now();
    await db().execute({
      sql: `INSERT INTO api_cache (key, body, fetched_at, expires_at) VALUES (?, ?, ?, ?)
            ON CONFLICT(key) DO UPDATE SET body = excluded.body, fetched_at = excluded.fetched_at, expires_at = excluded.expires_at`,
      args: [key, JSON.stringify(body), now, now + ttlSeconds * 1000],
    });
  } catch {
    // cache is best-effort
  }
}
