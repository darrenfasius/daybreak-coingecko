import { db, migrate } from "./db";

export interface LimitRule {
  bucket: string;
  limit: number;
  windowMs: number;
}

const MINUTE = 60_000;

export function ruleFor(pathname: string, params: URLSearchParams): LimitRule | null {
  if (pathname === "/api/search") return { bucket: "search", limit: 60, windowMs: MINUTE };
  if (pathname === "/api/img") return { bucket: "img", limit: 240, windowMs: MINUTE };
  if (pathname.startsWith("/coin/")) return { bucket: "coin", limit: 30, windowMs: MINUTE };
  if (pathname === "/briefing" && params.has("coin")) return { bucket: "coin-video", limit: 20, windowMs: MINUTE };
  if (pathname === "/wallet" && params.has("address")) return { bucket: "wallet", limit: 15, windowMs: MINUTE };
  return null;
}

export function clientId(headers: Headers): string {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "anonymous";
}

export function windowStart(now: number, windowMs: number): number {
  return Math.floor(now / windowMs) * windowMs;
}

export async function consume(rule: LimitRule, client: string, now = Date.now()): Promise<{ allowed: boolean; retryAfterSec: number }> {
  await migrate();
  const start = windowStart(now, rule.windowMs);
  const r = await db().execute({
    sql: `INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1)
          ON CONFLICT(key) DO UPDATE SET
            count = CASE WHEN rate_limits.window_start = excluded.window_start THEN rate_limits.count + 1 ELSE 1 END,
            window_start = excluded.window_start
          RETURNING count`,
    args: [`${rule.bucket}:${client}`, start],
  });
  const count = Number(r.rows[0]?.count ?? 0);
  return { allowed: count <= rule.limit, retryAfterSec: Math.max(1, Math.ceil((start + rule.windowMs - now) / 1000)) };
}

export async function pruneRateLimits(now = Date.now()): Promise<void> {
  await migrate();
  await db().execute({ sql: "DELETE FROM rate_limits WHERE window_start < ?", args: [now - 60 * MINUTE] });
}
