import "server-only";
import { randomBytes } from "node:crypto";
import { jwtVerify, SignJWT } from "jose";
import { cookies } from "next/headers";
import { db, migrate } from "../db";
import { isSolanaAddress } from "./siws";

/**
 * Wallet sessions. After a verified Sign In With Solana, the wallet address is stored in
 * an httpOnly, signed (HS256) session cookie. Nonces are single-use and expire after 10 minutes.
 */

const COOKIE = "daybreak_session";
const SESSION_DAYS = 30;
export const NONCE_TTL_MS = 10 * 60_000;

function secret(): Uint8Array {
  const s = process.env.SESSION_SECRET;
  if (!s || s.length < 32) throw new Error("SESSION_SECRET is missing or too short (use `openssl rand -hex 32`).");
  return new TextEncoder().encode(s);
}

export async function issueNonce(now = Date.now()): Promise<{ nonce: string; expiresAt: number }> {
  await migrate();
  const nonce = randomBytes(16).toString("hex");
  const expiresAt = now + NONCE_TTL_MS;
  await db().batch(
    [
      { sql: "DELETE FROM auth_nonces WHERE expires_at < ?", args: [now - 24 * 3600_000] },
      { sql: "INSERT INTO auth_nonces (nonce, expires_at) VALUES (?, ?)", args: [nonce, expiresAt] },
    ],
    "write",
  );
  return { nonce, expiresAt };
}

/** Marks a nonce used. Returns false if it doesn't exist, has expired, or was already used. */
export async function consumeNonce(nonce: string, now = Date.now()): Promise<boolean> {
  await migrate();
  const r = await db().execute({
    sql: "UPDATE auth_nonces SET used_at = ? WHERE nonce = ? AND used_at IS NULL AND expires_at >= ?",
    args: [now, nonce, now],
  });
  return r.rowsAffected === 1;
}

export async function createSession(address: string) {
  const token = await new SignJWT({ sub: address })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DAYS}d`)
    .sign(secret());
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_DAYS * 86400,
  });
}

/** The signed-in wallet address, or null. */
export async function getSessionAddress(): Promise<string | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret(), { algorithms: ["HS256"] });
    return typeof payload.sub === "string" && isSolanaAddress(payload.sub) ? payload.sub : null;
  } catch {
    return null;
  }
}

export async function clearSession() {
  (await cookies()).delete(COOKIE);
}
