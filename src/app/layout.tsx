import type { Metadata } from "next";
import { Fredoka, JetBrains_Mono, Nunito } from "next/font/google";
import Link from "next/link";
import { Attribution } from "@/components/Attribution";
import { Logo } from "@/components/Logo";
import "./globals.css";

const fredoka = Fredoka({ variable: "--font-fredoka", subsets: ["latin"], weight: ["500", "600", "700"] });
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["500", "700", "800", "900"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"], weight: ["500", "700"] });

export const metadata: Metadata = {
  title: "Signal · Solana market wire",
  description: "What is unusual on Solana right now, why it fired, and a video for each story. Data powered by CoinGecko API.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fredoka.variable} ${nunito.variable} ${jetbrains.variable} antialiased`}>
      <body className="flex min-h-dvh flex-col">
        <header className="sticky top-0 z-20 border-b-2 border-ink bg-card">
          <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-4 px-4 sm:px-6">
            <Link href="/" aria-label="Signal home">
              <Logo size={34} />
            </Link>
            <nav className="flex items-center gap-1 text-sm font-extrabold">
              <Link href="/" className="rounded-lg px-3 py-1.5 text-ink underline decoration-[3px] decoration-sky underline-offset-[6px]">
                Feed
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">{children}</main>
        <footer className="border-t-2 border-ink bg-card">
          <div className="mx-auto flex w-full max-w-6xl flex-col gap-3 px-4 py-6 sm:flex-row sm:items-center sm:justify-between sm:px-6">
            <div className="flex items-center gap-3">
              <Logo size={24} />
              <span className="text-sm font-bold text-ink-3">Solana market wire</span>
            </div>
            <Attribution />
          </div>
        </footer>
      </body>
    </html>
  );
}
