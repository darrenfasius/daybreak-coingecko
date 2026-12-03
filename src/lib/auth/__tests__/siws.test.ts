import { ed25519 } from "@noble/curves/ed25519.js";
import bs58 from "bs58";
import { describe, expect, it } from "vitest";
import { buildSiwsMessage, isEvmAddress, isSolanaAddress, parseSiwsMessage, verifySiws, verifySolanaSignature } from "../siws";

const { secretKey, publicKey } = ed25519.keygen();
const address = bs58.encode(publicKey);
const now = Date.UTC(2026, 11, 3, 6, 0, 0);
const fields = {
  domain: "daybreak.example",
  address,
  statement: "Sign in to Daybreak to save your briefing topics.",
  uri: "https://daybreak.example",
  version: "1",
  chainId: "mainnet",
  nonce: "a1b2c3d4e5f6",
  issuedAt: new Date(now).toISOString(),
  expirationTime: new Date(now + 10 * 60_000).toISOString(),
};
const enc = (s: string) => new TextEncoder().encode(s);

describe("SIWS message", () => {
  it("round-trips through build and parse", () => {
    const text = buildSiwsMessage(fields);
    expect(text.split("\n")[0]).toBe("daybreak.example wants you to sign in with your Solana account:");
    expect(parseSiwsMessage(text)).toEqual(fields);
  });
  it("parses a message without a statement", () => {
    const { domain, address: addr, uri, version, chainId, nonce, issuedAt, expirationTime } = fields;
    const noStatement = { domain, address: addr, uri, version, chainId, nonce, issuedAt, expirationTime };
    expect(parseSiwsMessage(buildSiwsMessage(noStatement))).toEqual(noStatement);
  });
  it("rejects malformed messages and unknown fields", () => {
    expect(parseSiwsMessage("hello")).toBeNull();
    expect(parseSiwsMessage(buildSiwsMessage(fields) + "\nEvil: 1")).toBeNull();
  });
});

describe("verifySiws", () => {
  const message = enc(buildSiwsMessage(fields));
  const signature = ed25519.sign(message, secretKey);
  const expectOk = { domain: "daybreak.example", now };

  it("accepts a genuine signature", () => {
    const r = verifySiws({ address, message, signature }, expectOk);
    expect(r.ok && r.fields.nonce).toBe("a1b2c3d4e5f6");
  });
  it("rejects a tampered message", () => {
    const tampered = enc(buildSiwsMessage({ ...fields, nonce: "other" }));
    expect(verifySiws({ address, message: tampered, signature }, expectOk)).toEqual({ ok: false, reason: "bad_signature" });
  });
  it("rejects someone else's key claiming the address", () => {
    const other = ed25519.keygen();
    const sig = ed25519.sign(message, other.secretKey);
    expect(verifySiws({ address, message, signature: sig }, expectOk)).toEqual({ ok: false, reason: "bad_signature" });
  });
  it("rejects a different claimed address", () => {
    const other = bs58.encode(ed25519.keygen().publicKey);
    expect(verifySiws({ address: other, message, signature }, expectOk)).toEqual({ ok: false, reason: "address_mismatch" });
  });
  it("rejects a message for another site", () => {
    expect(verifySiws({ address, message, signature }, { domain: "phish.example", now })).toEqual({ ok: false, reason: "wrong_domain" });
  });
  it("rejects expired and future-dated messages", () => {
    expect(verifySiws({ address, message, signature }, { ...expectOk, now: now + 11 * 60_000 })).toEqual({ ok: false, reason: "expired" });
    expect(verifySiws({ address, message, signature }, { ...expectOk, now: now - 5 * 60_000 })).toEqual({ ok: false, reason: "not_yet_valid" });
  });
});

describe("addresses", () => {
  it("validates Solana and EVM addresses", () => {
    expect(isSolanaAddress(address)).toBe(true);
    expect(isSolanaAddress("5oNhn2ESFHgg52xiEKBt93cEEnbsoUoekcxXsWpLbHUJ")).toBe(true);
    expect(isSolanaAddress("0OIl")).toBe(false);
    expect(isSolanaAddress("x".repeat(40))).toBe(false);
    expect(isEvmAddress("0x9642b23ed1e01df1092b92641051881a322f5d4e")).toBe(true);
    expect(isEvmAddress("0x123")).toBe(false);
  });
  it("verifySolanaSignature rejects wrong lengths", () => {
    expect(verifySolanaSignature(enc("x"), new Uint8Array(10), address)).toBe(false);
  });
});
