import type { Metadata } from "next";
import { Fredoka, JetBrains_Mono, Nunito } from "next/font/google";
import Link from "next/link";
import { Attribution } from "@/components/Attribution";
import { Mascot } from "@/components/Mascot";
import "./globals.css";

const fredoka = Fredoka({ variable: "--font-fredoka", subsets: ["latin"], weight: ["500", "600", "700"] });
const nunito = Nunito({ variable: "--font-nunito", subsets: ["latin"], weight: ["500", "700", "800", "900"] });
const jetbrains = JetBrains_Mono({ variable: "--font-jetbrains", subsets: ["latin"], weight: ["500", "700"] });

export const metadata: Metadata = {
  title: "Signal",
  description: "A Solana market newsroom: what is unusual right now, why, and a video for each story.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${fredoka.variable} ${nunito.variable} ${jetbrains.variable} antialiased`}>
      <body className="min-h-dvh flex flex-col">
        <header className="mx-auto w-full max-w-6xl px-4 pt-5 sm:px-6">
          <div className="sticker flex items-center justify-between gap-3 px-4 py-2">
            <Link href="/" className="flex items-center gap-2">
              <Mascot size={44} />
              <span className="font-display text-2xl font-bold tracking-tight">Signal</span>
            </Link>
            <nav className="flex items-center gap-2 text-sm font-extrabold">
              <Link href="/" className="chip bg-sky-soft">
                Feed
              </Link>
            </nav>
          </div>
        </header>
        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6">{children}</main>
        <footer className="mx-auto w-full max-w-6xl px-4 pb-8 sm:px-6">
          <Attribution />
        </footer>
      </body>
    </html>
  );
}
