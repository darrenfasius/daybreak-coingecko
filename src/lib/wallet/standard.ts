"use client";

import { SolanaSignIn, SolanaSignMessage, type SolanaSignInFeature, type SolanaSignMessageFeature } from "@solana/wallet-standard-features";
import { getWallets } from "@wallet-standard/app";
import type { Wallet, WalletAccount } from "@wallet-standard/base";
import { StandardConnect, StandardDisconnect, type StandardConnectFeature, type StandardDisconnectFeature } from "@wallet-standard/features";
import { buildSiwsMessage } from "../auth/siws";

/**
 * Solana wallets via the Wallet Standard (Phantom, Solflare, Backpack, ...).
 * No wallet-specific code: any wallet that registers solana:mainnet and can sign works.
 */

export const SOLANA_MAINNET = "solana:mainnet";

export function isSolanaWallet(w: Wallet): boolean {
  return w.chains.includes(SOLANA_MAINNET) && StandardConnect in w.features && (SolanaSignIn in w.features || SolanaSignMessage in w.features);
}

/** Currently installed Solana wallets, and a subscription for wallets that register later. */
/** Installed Solana wallets, one per name (some wallets register more than once). */
export function listSolanaWallets(): Wallet[] {
  const seen = new Set<string>();
  return getWallets()
    .get()
    .filter(isSolanaWallet)
    .filter((w) => !seen.has(w.name) && !!seen.add(w.name));
}
export function onWalletsChanged(cb: () => void): () => void {
  const w = getWallets();
  const a = w.on("register", cb);
  const b = w.on("unregister", cb);
  return () => {
    a();
    b();
  };
}

export async function connectWallet(wallet: Wallet): Promise<WalletAccount> {
  const { connect } = (wallet.features as StandardConnectFeature)[StandardConnect];
  const { accounts } = await connect();
  const account = accounts.find((a) => a.chains.includes(SOLANA_MAINNET)) ?? accounts[0];
  if (!account) throw new Error(`${wallet.name} didn't share an account`);
  return account;
}

export async function disconnectWallet(wallet: Wallet) {
  const f = (wallet.features as Partial<StandardDisconnectFeature>)[StandardDisconnect];
  await f?.disconnect().catch(() => undefined);
}

const toB64 = (u: Uint8Array) => btoa(String.fromCharCode(...u));

/**
 * Sign In With Solana: get a nonce from the server, have the wallet sign the SIWS
 * message (natively via solana:signIn when supported, else solana:signMessage on the
 * same text), and let the server verify it and start a session.
 */
export async function signInWithWallet(wallet: Wallet): Promise<string> {
  const { nonce } = (await (await fetch("/api/auth/nonce", { method: "POST" })).json()) as { nonce: string };
  const now = Date.now();
  const input = {
    domain: window.location.host,
    statement: "Sign in to Daybreak to save your daily briefing. This doesn't send a transaction or cost anything.",
    uri: window.location.origin,
    version: "1",
    chainId: "mainnet",
    nonce,
    issuedAt: new Date(now).toISOString(),
    expirationTime: new Date(now + 10 * 60_000).toISOString(),
  };

  let address: string;
  let message: Uint8Array;
  let signature: Uint8Array;
  if (SolanaSignIn in wallet.features) {
    const [out] = await (wallet.features as SolanaSignInFeature)[SolanaSignIn].signIn(input);
    address = out.account.address;
    message = out.signedMessage;
    signature = out.signature;
  } else {
    const account = await connectWallet(wallet);
    address = account.address;
    message = new TextEncoder().encode(buildSiwsMessage({ ...input, address }));
    const [out] = await (wallet.features as SolanaSignMessageFeature)[SolanaSignMessage].signMessage({ account, message });
    message = out.signedMessage;
    signature = out.signature;
  }

  const res = await fetch("/api/auth/verify", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ address, message: toB64(message), signature: toB64(signature) }),
  });
  const body = (await res.json()) as { address?: string; error?: string };
  if (!res.ok || !body.address) throw new Error(body.error ?? "Sign-in failed");
  return body.address;
}
