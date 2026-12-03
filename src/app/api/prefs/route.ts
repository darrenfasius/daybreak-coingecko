import { z } from "zod";
import { getSessionAddress } from "@/lib/auth/session";
import { db, migrate } from "@/lib/db";
import { FORMATS, TOPICS } from "@/video/schema";

export const dynamic = "force-dynamic";

const Prefs = z.object({
  topics: z.array(z.enum(TOPICS)).max(TOPICS.length),
  format: z.enum(Object.keys(FORMATS) as [keyof typeof FORMATS, ...(keyof typeof FORMATS)[]]),
});

/** The signed-in wallet's saved briefing choices (null if none saved yet). */
export async function GET() {
  const address = await getSessionAddress();
  if (!address) return Response.json({ error: "Not signed in" }, { status: 401 });
  await migrate();
  const r = await db().execute({ sql: "SELECT topics, format FROM user_prefs WHERE address = ?", args: [address] });
  const row = r.rows[0];
  const prefs = row ? Prefs.safeParse({ topics: JSON.parse(String(row.topics)), format: String(row.format) }) : null;
  return Response.json({ address, prefs: prefs?.success ? prefs.data : null }, { headers: { "cache-control": "no-store" } });
}

/** Saves briefing choices for the signed-in wallet. */
export async function PUT(req: Request) {
  const address = await getSessionAddress();
  if (!address) return Response.json({ error: "Not signed in" }, { status: 401 });
  const parsed = Prefs.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid preferences" }, { status: 400 });
  await migrate();
  await db().execute({
    sql: `INSERT INTO user_prefs (address, topics, format, updated_at) VALUES (?, ?, ?, ?)
          ON CONFLICT(address) DO UPDATE SET topics = excluded.topics, format = excluded.format, updated_at = excluded.updated_at`,
    args: [address, JSON.stringify([...new Set(parsed.data.topics)]), parsed.data.format, Date.now()],
  });
  return Response.json({ address, prefs: parsed.data });
}
