"use client";

import type { Wallet } from "@wallet-standard/base";
import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { signIn, signOut, useSession } from "@/lib/wallet/session-store";
import { listSolanaWallets, onWalletsChanged } from "@/lib/wallet/standard";

const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

let cachedWallets: Wallet[] = [];
function walletsSnapshot() {
  const next = listSolanaWallets();
  if (next.length !== cachedWallets.length || next.some((w, i) => w !== cachedWallets[i])) cachedWallets = next;
  return cachedWallets;
}
const EMPTY: Wallet[] = [];

/** Header control: sign in with a Solana wallet, or show the signed-in wallet with a menu. */
export function WalletButton() {
  const { address, loaded } = useSession();
  const wallets = useSyncExternalStore(onWalletsChanged, walletsSnapshot, () => EMPTY);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => !ref.current?.contains(e.target as Node) && setOpen(false);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function choose(w: Wallet) {
    setBusy(w.name);
    setError(null);
    try {
      await signIn(w);
      setOpen(false);
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      setError(/reject|denied|cancel/i.test(msg) ? "Request cancelled in your wallet." : msg);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        disabled={!loaded}
        className={`inline-flex h-8 items-center gap-2 whitespace-nowrap rounded-lg border px-2.5 text-sm sm:px-3 transition-colors disabled:opacity-50 ${
          address ? "border-line text-text hover:border-line-strong" : "border-accent/40 bg-accent-soft text-text hover:border-accent/70"
        }`}
      >
        {address ? (
          <>
            <span className="size-1.5 rounded-full bg-up" aria-hidden />
            <span className="num sm:hidden">{address.slice(0, 4)}</span>
            <span className="num hidden sm:inline">{short(address)}</span>
          </>
        ) : (
          "Sign in"
        )}
      </button>

      {open && (
        <div role="menu" className="absolute right-0 top-full z-40 mt-2 w-72 rounded-xl border border-line-strong bg-surface-2 p-2 shadow-2xl">
          {address ? (
            <>
              <p className="px-2 pb-2 pt-1 text-[11px] text-text-3">Signed in with Solana</p>
              <Link role="menuitem" href={`/wallet?address=${address}`} onClick={() => setOpen(false)} className="block rounded-lg px-2 py-2 text-sm text-text hover:bg-surface-3">
                My wallet
              </Link>
              <Link role="menuitem" href="/briefing" onClick={() => setOpen(false)} className="block rounded-lg px-2 py-2 text-sm text-text hover:bg-surface-3">
                My briefing
              </Link>
              <button
                role="menuitem"
                type="button"
                onClick={async () => {
                  await signOut();
                  setOpen(false);
                }}
                className="block w-full rounded-lg px-2 py-2 text-left text-sm text-text-2 hover:bg-surface-3"
              >
                Sign out
              </button>
            </>
          ) : (
            <>
              <p className="px-2 pb-2 pt-1 text-xs leading-relaxed text-text-2">
                Sign in with a Solana wallet to save your briefing. It&apos;s a free signature, not a transaction.
              </p>
              {wallets.length > 0 ? (
                <ul className="space-y-1">
                  {wallets.map((w, i) => (
                    <li key={`${w.name}#${i}`}>
                      <button
                        role="menuitem"
                        type="button"
                        disabled={busy !== null}
                        onClick={() => choose(w)}
                        className="flex w-full items-center gap-3 rounded-lg px-2 py-2 text-left text-sm text-text hover:bg-surface-3 disabled:opacity-60"
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element -- wallet-provided data: URI icon */}
                        <img src={w.icon} alt="" className="size-6 rounded-md" />
                        <span className="flex-1">{w.name}</span>
                        {busy === w.name && <span className="text-[11px] text-text-3">Check your wallet…</span>}
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="rounded-lg bg-surface-3/60 px-2 py-2 text-xs text-text-2">
                  No Solana wallet found in this browser.{" "}
                  <a href="https://phantom.com/download" target="_blank" rel="noopener noreferrer" className="text-accent underline">
                    Get Phantom
                  </a>
                </p>
              )}
              {error && <p className="px-2 pt-2 text-xs text-down">{error}</p>}
              <Link href="/wallet" onClick={() => setOpen(false)} className="mt-2 block border-t border-line px-2 pt-2 text-xs text-text-3 hover:text-text-2">
                Or look up any wallet address →
              </Link>
            </>
          )}
        </div>
      )}
    </div>
  );
}
