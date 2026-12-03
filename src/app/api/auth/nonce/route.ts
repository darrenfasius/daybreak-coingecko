import { issueNonce } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

/** A fresh single-use nonce for Sign In With Solana. */
export async function POST() {
  const { nonce, expiresAt } = await issueNonce();
  return Response.json({ nonce, expiresAt }, { headers: { "cache-control": "no-store" } });
}
