import { db, migrate } from "./db";
import type { EventKind, Reason } from "./score/types";

export interface MarketEvent<D = Record<string, unknown>, C = unknown> {
  id: string;
  kind: EventKind;
  subjectId: string;
  title: string;
  symbol: string | null;
  imageUrl: string | null;
  score: number;
  surprise: number;
  direction: "up" | "down" | "flat" | null;
  reasons: Reason[];
  components: C;
  /** Everything a video template needs. All values come from CoinGecko responses. */
  data: D;
  detectedAt: number; // unix ms
  windowStart: number; // unix seconds, start of the window the event describes
}

export async function upsertEvent(e: MarketEvent) {
  await migrate();
  await db().execute({
    sql: `INSERT INTO events (id, kind, subject_id, title, symbol, image_url, score, surprise, direction, reasons, components, data, detected_at, window_start)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
          ON CONFLICT(id) DO UPDATE SET
            title = excluded.title, symbol = excluded.symbol, image_url = excluded.image_url,
            score = excluded.score, surprise = excluded.surprise, direction = excluded.direction,
            reasons = excluded.reasons, components = excluded.components, data = excluded.data,
            detected_at = excluded.detected_at`,
    args: [
      e.id,
      e.kind,
      e.subjectId,
      e.title,
      e.symbol,
      e.imageUrl,
      e.score,
      e.surprise,
      e.direction,
      JSON.stringify(e.reasons),
      JSON.stringify(e.components),
      JSON.stringify(e.data),
      e.detectedAt,
      e.windowStart,
    ],
  });
}

export async function listEvents(
  opts: { kind?: EventKind; minScore?: number; sinceMs?: number; withinHours?: number; limit?: number } = {},
) {
  await migrate();
  if (opts.withinHours !== undefined) opts = { ...opts, sinceMs: Date.now() - opts.withinHours * 3600_000 };
  const where: string[] = [];
  const args: (string | number)[] = [];
  if (opts.kind) {
    where.push("kind = ?");
    args.push(opts.kind);
  }
  if (opts.minScore !== undefined) {
    where.push("score >= ?");
    args.push(opts.minScore);
  }
  if (opts.sinceMs !== undefined) {
    where.push("detected_at >= ?");
    args.push(opts.sinceMs);
  }
  const sql = `SELECT * FROM events ${where.length ? "WHERE " + where.join(" AND ") : ""}
               ORDER BY detected_at DESC, score DESC LIMIT ?`;
  args.push(opts.limit ?? 100);
  const r = await db().execute({ sql, args });
  return r.rows.map(rowToEvent);
}

export async function getEvent(id: string) {
  await migrate();
  const r = await db().execute({ sql: "SELECT * FROM events WHERE id = ?", args: [id] });
  return r.rows[0] ? rowToEvent(r.rows[0]) : null;
}

function rowToEvent(r: Record<string, unknown>): MarketEvent {
  return {
    id: String(r.id),
    kind: String(r.kind) as EventKind,
    subjectId: String(r.subject_id),
    title: String(r.title),
    symbol: (r.symbol as string) ?? null,
    imageUrl: (r.image_url as string) ?? null,
    score: Number(r.score),
    surprise: Number(r.surprise),
    direction: (r.direction as MarketEvent["direction"]) ?? null,
    reasons: JSON.parse(String(r.reasons)),
    components: JSON.parse(String(r.components)),
    data: JSON.parse(String(r.data)),
    detectedAt: Number(r.detected_at),
    windowStart: Number(r.window_start),
  };
}
