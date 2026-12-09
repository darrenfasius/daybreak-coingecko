"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { isEvmAddress, isSolanaAddress } from "@/lib/wallet/address";

export function WalletLookup({ initial }: { initial?: string }) {
  const router = useRouter();
  const [value, setValue] = useState(initial ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const go = (a: string) => {
    const v = a.trim();
    if (!isSolanaAddress(v) && !isEvmAddress(v)) {
      setError("That doesn't look like a Solana or EVM (0x…) address.");
      return;
    }
    setError(null);
    startTransition(() => router.push(`/wallet?address=${encodeURIComponent(v)}`));
  };

  return (
    <div className="space-y-2">
      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          go(value);
        }}
      >
        <label htmlFor="wallet-address" className="sr-only">
          Wallet address
        </label>
        <input
          id="wallet-address"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Paste a Solana or EVM wallet address"
          spellCheck={false}
          autoComplete="off"
          className="num h-10 min-w-0 flex-1 rounded-lg border border-line bg-bg/60 px-3 text-sm text-text placeholder:text-text-3 focus:border-accent/60 focus:outline-none"
        />
        <button
          type="submit"
          disabled={pending}
          aria-busy={pending}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-accent px-4 sm:min-w-[8.5rem] text-sm font-medium text-bg transition-opacity hover:opacity-90 disabled:cursor-wait disabled:opacity-80"
        >
          {pending && (
            <svg className="size-3.5 motion-safe:animate-spin" viewBox="0 0 16 16" fill="none" aria-hidden>
              <circle cx="8" cy="8" r="6" stroke="currentColor" strokeOpacity="0.3" strokeWidth="2" />
              <path d="M14 8a6 6 0 0 0-6-6" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
            </svg>
          )}
          {pending ? "Looking up" : "Look up"}
        </button>
      </form>
      {error && <p className="text-xs text-down">{error}</p>}
    </div>
  );
}
