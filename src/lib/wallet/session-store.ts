"use client";

import { useSyncExternalStore } from "react";
import type { Wallet } from "@wallet-standard/base";
import { signInWithWallet } from "./standard";

/**
 * Client view of the wallet session, shared by the header and any page that needs it.
 * The server is the source of truth (httpOnly cookie); this mirrors /api/auth/session.
 */

interface SessionState {
  address: string | null;
  loaded: boolean;
}

let state: SessionState = { address: null, loaded: false };
const listeners = new Set<() => void>();
const emit = (next: SessionState) => {
  state = next;
  listeners.forEach((l) => l());
};

let loading: Promise<void> | null = null;
export function refreshSession(): Promise<void> {
  loading ??= fetch("/api/auth/session", { cache: "no-store" })
    .then((r) => r.json() as Promise<{ address: string | null }>)
    .then((b) => emit({ address: b.address, loaded: true }))
    .catch(() => emit({ address: null, loaded: true }))
    .finally(() => {
      loading = null;
    });
  return loading;
}

export async function signIn(wallet: Wallet): Promise<string> {
  const address = await signInWithWallet(wallet);
  emit({ address, loaded: true });
  return address;
}

export async function signOut() {
  await fetch("/api/auth/session", { method: "DELETE" });
  emit({ address: null, loaded: true });
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!state.loaded) void refreshSession();
  return () => listeners.delete(cb);
}

const SERVER: SessionState = { address: null, loaded: false };
export function useSession(): SessionState {
  return useSyncExternalStore(subscribe, () => state, () => SERVER);
}
