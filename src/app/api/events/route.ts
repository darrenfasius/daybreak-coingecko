import { listEvents } from "@/lib/events";
import type { EventKind } from "@/lib/score/types";

export const dynamic = "force-dynamic";

/** GET /api/events?kind=mover&minScore=60&hours=24 */
export async function GET(req: Request) {
  const p = new URL(req.url).searchParams;
  const kind = p.get("kind") as EventKind | null;
  const events = await listEvents({
    kind: kind ?? undefined,
    minScore: p.has("minScore") ? Number(p.get("minScore")) : undefined,
    withinHours: Number(p.get("hours") ?? 24),
    limit: Math.min(500, Number(p.get("limit") ?? 100)),
  });
  return Response.json({ events, attribution: "Data powered by CoinGecko API (https://www.coingecko.com/en/api/)" });
}
