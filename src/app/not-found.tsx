import type { Metadata } from "next";
import Link from "next/link";
import { CoinSearchPanel } from "@/components/search/CoinSearchPanel";

export const metadata: Metadata = {
  title: "Not found",
};

export default function NotFound() {
  return (
    <div className="relative">
      <div className="daybreak-glow" aria-hidden />
      <div className="relative mx-auto w-full max-w-2xl px-4 py-16 sm:px-6">
        <p className="eyebrow">Not found</p>
        <h1 className="mt-3 text-3xl font-medium tracking-[-0.03em]">There&apos;s nothing at this address</h1>
        <p className="mt-3 text-[15px] leading-relaxed text-text-2">
          If you were looking for a coin, CoinGecko doesn&apos;t list one with that ID. Search for it by name or ticker instead, or go back to{" "}
          <Link href="/" className="text-text underline decoration-line-strong underline-offset-2">
            Today
          </Link>
          .
        </p>
        <div className="card mt-8 p-5 sm:p-6">
          <CoinSearchPanel variant="widget" />
        </div>
      </div>
    </div>
  );
}
