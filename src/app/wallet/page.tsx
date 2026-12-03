import type { Metadata } from "next";
import { WalletLookup } from "@/components/wallet/WalletLookup";
import { WalletView } from "@/components/wallet/WalletView";
import { getWalletOverview, walletKind, type WalletOverview } from "@/lib/market/data/wallet";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Wallet",
  description: "See any Solana or EVM wallet's holdings, today's change, holder trends and profit and loss. Data powered by CoinGecko API.",
};

export default async function WalletPage({ searchParams }: PageProps<"/wallet">) {
  const { address: raw } = await searchParams;
  const address = typeof raw === "string" ? raw.trim() : "";
  let data: WalletOverview | null = null;
  let error: string | null = null;
  if (address) {
    if (!walletKind(address)) error = "That isn't a valid Solana or EVM wallet address.";
    else {
      try {
        data = await getWalletOverview(address);
      } catch (e) {
        console.error("[wallet] lookup failed:", e);
        error = "CoinGecko couldn't load this wallet right now. Very large wallets sometimes time out; try again in a moment.";
      }
    }
  }

  return (
    <div className="relative">
      <div className="daybreak-glow" aria-hidden />
      <div className="relative mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <header className="max-w-2xl">
          <p className="eyebrow">Wallet</p>
          <h1 className="mt-3 text-3xl font-medium tracking-[-0.03em] sm:text-4xl">What&apos;s in this wallet, and how is it doing?</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-text-2">
            Paste any Solana or EVM address. Read-only: Daybreak only reads public on-chain data, so nothing is signed or sent.
          </p>
        </header>
        <WalletLookup initial={address} />
        {error && (
          <div className="card p-5 text-sm text-text-2" role="alert">
            {error}
          </div>
        )}
        {data && <WalletView data={data} />}
      </div>
    </div>
  );
}
