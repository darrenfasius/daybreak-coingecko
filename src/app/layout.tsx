import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import Link from "next/link";
import { Attribution } from "@/components/Attribution";
import { Logo } from "@/components/brand/Logo";
import { CoinSearch } from "@/components/shell/CoinSearch";
import { NavLinks } from "@/components/shell/NavLinks";
import "./globals.css";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: { default: "Daybreak · The crypto market, explained every morning", template: "%s · Daybreak" },
  description:
    "The crypto market explained in plain words: market overview, sentiment, leverage, money flows, narratives, coin pages and wallet lookup, plus a short video briefing of the market or any coin. Data powered by CoinGecko API.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geist.variable} ${geistMono.variable}`}>
      <body className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-30 border-b border-line bg-bg/80 backdrop-blur-xl">
          <div className="mx-auto flex h-14 w-full max-w-7xl items-center gap-3 px-4 sm:gap-6 sm:px-6">
            <Link href="/" aria-label="Daybreak home" className="rounded-md">
              <Logo size={20} compact />
            </Link>
            <NavLinks />
            <div className="ml-auto">
              <CoinSearch />
            </div>
          </div>
        </header>
        <main className="flex-1">{children}</main>
        <footer className="border-t border-line">
          <div className="mx-auto flex w-full max-w-7xl flex-col gap-2 px-4 py-8 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex items-center gap-3 text-xs text-text-3">
              <Logo size={16} idSuffix="-footer" />
              <span>The crypto market, explained every morning.</span>
            </div>
            <div className="flex items-center gap-4">
              <Link href="/terms" className="text-xs text-text-3 underline decoration-line-strong underline-offset-[3px] transition-colors hover:text-text">
                Terms
              </Link>
              <Attribution />
            </div>
          </div>
        </footer>
      </body>
    </html>
  );
}
