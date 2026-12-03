"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { isEvmAddress, isSolanaAddress } from "@/lib/auth/siws";
import { useSession } from "@/lib/wallet/session-store";

/** Look up any Solana or EVM address, or the signed-in wallet. */
export function WalletLookup({ initial }: { initial?: string }) {
  const router = useRouter();
  const { address } = useSession();
  const [value, setValue] = useState(initial ?? "");
  const [error, setError] = useState<string | null>(null);

  const go = (a: string) => {
    const v = a.trim();
    if (!isSolanaAddress(v) && !isEvmAddress(v)) {
      setError("That doesn't look like a Solana or EVM (0x…) address.");
      return;
    }
    setError(null);
    router.push(`/wallet?address=${encodeURIComponent(v)}`);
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
        <button type="submit" className="h-10 rounded-lg bg-accent px-4 text-sm font-medium text-bg transition-opacity hover:opacity-90">
          Look up
        </button>
        {address && (
          <button type="button" onClick={() => go(address)} className="h-10 rounded-lg border border-line px-4 text-sm text-text-2 transition-colors hover:border-line-strong hover:text-text">
            Use my wallet
          </button>
        )}
      </form>
      {error && <p className="text-xs text-down">{error}</p>}
    </div>
  );
}
