import { z } from "zod";
import { consumeNonce, createSession } from "@/lib/auth/session";
import { isSolanaAddress, verifySiws } from "@/lib/auth/siws";

export const dynamic = "force-dynamic";

const Body = z.object({
  address: z.string().refine(isSolanaAddress, "not a Solana address"),
  /** base64 of the exact bytes the wallet signed */
  message: z.string().max(4000),
  /** base64 ed25519 signature */
  signature: z.string().max(200),
});

const b64 = (s: string) => new Uint8Array(Buffer.from(s, "base64"));

/**
 * Verifies a signed Sign In With Solana message and starts a session.
 * Checks: format, domain (this host), address, ed25519 signature, time window,
 * and that the nonce was issued by us, is unexpired and unused.
 */
export async function POST(req: Request) {
  const parsed = Body.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid request" }, { status: 400 });
  const { address, message, signature } = parsed.data;

  const host = req.headers.get("x-forwarded-host") ?? new URL(req.url).host;
  const result = verifySiws({ address, message: b64(message), signature: b64(signature) }, { domain: host, now: Date.now() });
  if (!result.ok) return Response.json({ error: `Sign-in rejected: ${result.reason.replace(/_/g, " ")}` }, { status: 401 });
  if (!(await consumeNonce(result.fields.nonce!))) return Response.json({ error: "Sign-in rejected: nonce expired or already used" }, { status: 401 });

  await createSession(address);
  return Response.json({ address });
}
