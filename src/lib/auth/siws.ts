import { ed25519 } from "@noble/curves/ed25519.js";
import bs58 from "bs58";

/**
 * Sign In With Solana (SIWS). The message format follows the Solana Wallet Standard's
 * solana:signIn spec (CAIP-122 style), so wallets that implement signIn natively and
 * wallets that only implement signMessage produce the same verifiable text.
 *
 *   {domain} wants you to sign in with your Solana account:
 *   {address}
 *
 *   {statement}
 *
 *   URI: {uri}
 *   Version: 1
 *   Chain ID: mainnet
 *   Nonce: {nonce}
 *   Issued At: {issuedAt}
 *   Expiration Time: {expirationTime}
 */

export interface SiwsFields {
  domain: string;
  address: string;
  statement?: string;
  uri?: string;
  version?: string;
  chainId?: string;
  nonce?: string;
  issuedAt?: string;
  expirationTime?: string;
}

const HEADER = " wants you to sign in with your Solana account:";

export function buildSiwsMessage(f: SiwsFields): string {
  let m = `${f.domain}${HEADER}\n${f.address}`;
  if (f.statement) m += `\n\n${f.statement}`;
  const fields: [string, string | undefined][] = [
    ["URI", f.uri],
    ["Version", f.version],
    ["Chain ID", f.chainId],
    ["Nonce", f.nonce],
    ["Issued At", f.issuedAt],
    ["Expiration Time", f.expirationTime],
  ];
  const lines = fields.filter(([, v]) => v !== undefined).map(([k, v]) => `${k}: ${v}`);
  if (lines.length) m += `\n\n${lines.join("\n")}`;
  return m;
}

const KEYS: Record<string, keyof SiwsFields> = {
  URI: "uri",
  Version: "version",
  "Chain ID": "chainId",
  Nonce: "nonce",
  "Issued At": "issuedAt",
  "Expiration Time": "expirationTime",
};

/** Parses a SIWS message. Returns null for anything that isn't in the expected format. */
export function parseSiwsMessage(text: string): SiwsFields | null {
  const lines = text.split("\n");
  const head = lines[0] ?? "";
  if (!head.endsWith(HEADER)) return null;
  const domain = head.slice(0, -HEADER.length);
  const address = lines[1] ?? "";
  if (!domain || !address) return null;
  const out: SiwsFields = { domain, address };
  let i = 2;
  if (lines[i] === "" && lines[i + 1] !== undefined && !/^[A-Za-z ]+: /.test(lines[i + 1])) {
    out.statement = lines[i + 1];
    i += 2;
  }
  for (; i < lines.length; i++) {
    const line = lines[i];
    if (line === "") continue;
    const m = /^([A-Za-z ]+): (.*)$/.exec(line);
    if (!m || !(m[1] in KEYS)) return null;
    out[KEYS[m[1]]] = m[2];
  }
  return out;
}

/** True if `signature` is `address`'s ed25519 signature over `message`. */
export function verifySolanaSignature(message: Uint8Array, signature: Uint8Array, address: string): boolean {
  let pub: Uint8Array;
  try {
    pub = bs58.decode(address);
  } catch {
    return false;
  }
  if (pub.length !== 32 || signature.length !== 64) return false;
  try {
    return ed25519.verify(signature, message, pub);
  } catch {
    return false;
  }
}

export type VerifyFailure = "bad_format" | "wrong_domain" | "address_mismatch" | "bad_signature" | "no_nonce" | "expired" | "not_yet_valid";

/**
 * Full SIWS check, except the nonce lookup (done against the database by the caller):
 * format, domain, claimed address, signature, and time window.
 */
export function verifySiws(
  input: { address: string; message: Uint8Array; signature: Uint8Array },
  expect: { domain: string; now: number },
): { ok: true; fields: SiwsFields } | { ok: false; reason: VerifyFailure } {
  const fields = parseSiwsMessage(new TextDecoder().decode(input.message));
  if (!fields) return { ok: false, reason: "bad_format" };
  if (fields.domain !== expect.domain) return { ok: false, reason: "wrong_domain" };
  if (fields.address !== input.address) return { ok: false, reason: "address_mismatch" };
  if (!verifySolanaSignature(input.message, input.signature, input.address)) return { ok: false, reason: "bad_signature" };
  if (!fields.nonce) return { ok: false, reason: "no_nonce" };
  if (fields.expirationTime && Date.parse(fields.expirationTime) < expect.now) return { ok: false, reason: "expired" };
  if (fields.issuedAt && Date.parse(fields.issuedAt) > expect.now + 60_000) return { ok: false, reason: "not_yet_valid" };
  return { ok: true, fields };
}

/** Solana addresses are base58-encoded 32-byte public keys. */
export function isSolanaAddress(s: string): boolean {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)) return false;
  try {
    return bs58.decode(s).length === 32;
  } catch {
    return false;
  }
}

export function isEvmAddress(s: string): boolean {
  return /^0x[0-9a-fA-F]{40}$/.test(s);
}
