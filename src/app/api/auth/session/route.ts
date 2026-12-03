import { clearSession, getSessionAddress } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

/** Who is signed in. */
export async function GET() {
  return Response.json({ address: await getSessionAddress() }, { headers: { "cache-control": "no-store" } });
}

/** Sign out. */
export async function DELETE() {
  await clearSession();
  return Response.json({ address: null });
}
