import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { BriefingStudio } from "@/components/briefing/BriefingStudio";
import { CoinStudio, CoinStudioEmpty } from "@/components/briefing/CoinStudio";
import { StudioSkeleton } from "@/components/briefing/StudioSkeleton";
import { serverNow } from "@/lib/clock";
import { buildCoinVideo } from "@/lib/market/coin-video";
import { getBriefingData } from "@/lib/market/data/briefing";
import { CoinNotFound, getCoinPage } from "@/lib/market/data/coin";
import type { CoinVideoData } from "@/video/coin-schema";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your briefing",
  description: "Today's crypto market, or any single coin, as a short motion video you can export and post.",
};

async function loadCoin(id: string, now: number): Promise<{ data: CoinVideoData } | { error: string }> {
  try {
    return { data: buildCoinVideo(await getCoinPage(id), now) };
  } catch (e) {
    if (e instanceof CoinNotFound) return { error: "CoinGecko doesn't list that coin. Try another one." };
    console.error("[briefing] coin video failed:", e);
    return { error: "Couldn't load that coin from CoinGecko right now. Try again in a moment." };
  }
}

export default async function BriefingPage({ searchParams }: PageProps<"/briefing">) {
  const sp = await searchParams;
  const coinId = typeof sp.coin === "string" && sp.coin.length <= 100 ? sp.coin : null;
  const mode = coinId || sp.mode === "coin" ? "coin" : "market";
  const now = serverNow();
  const date = new Date(now).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

  const tab = (href: string, label: string, on: boolean) => (
    <Link href={href} aria-current={on ? "page" : undefined} className={`rounded-md px-3 py-1.5 text-sm transition-colors ${on ? "bg-surface-3 text-text" : "text-text-3 hover:text-text"}`}>
      {label}
    </Link>
  );

  return (
    <div className="relative">
      <div className="daybreak-glow" aria-hidden />
      <div className="relative mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <header className="mb-8 flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="eyebrow">Your briefing · {date}</p>
            <h1 className="mt-3 text-3xl font-medium tracking-[-0.03em] sm:text-4xl">{mode === "coin" ? "Any coin, as a short video" : "Today's market, as a short video"}</h1>
            <p className="mt-3 text-[15px] leading-relaxed text-text-2">
              {mode === "coin"
                ? "Pick a coin: its price, holders, who owns it, how it did against Bitcoin, AI insight and news, in one clip."
                : "Pick the topics you follow and a format. The preview updates instantly; export renders an MP4 right in your browser, ready to post."}
            </p>
          </div>
          <nav aria-label="Video type" className="flex shrink-0 gap-1 self-start rounded-lg border border-line bg-surface/60 p-1 sm:self-auto">
            {tab("/briefing", "Market today", mode === "market")}
            {tab("/briefing?mode=coin", "A coin", mode === "coin")}
          </nav>
        </header>
        {mode === "market" ? (
          <Suspense fallback={<StudioSkeleton label="Loading today's market from CoinGecko" />}>
            <MarketMode now={now} />
          </Suspense>
        ) : coinId ? (
          <Suspense key={coinId} fallback={<StudioSkeleton label="Loading this coin from CoinGecko" />}>
            <CoinMode id={coinId} now={now} />
          </Suspense>
        ) : (
          <CoinStudioEmpty />
        )}
      </div>
    </div>
  );
}

async function MarketMode({ now }: { now: number }) {
  return <BriefingStudio data={await getBriefingData(now)} />;
}

async function CoinMode({ id, now }: { id: string; now: number }) {
  const r = await loadCoin(id, now);
  return "error" in r ? <CoinStudioEmpty error={r.error} /> : <CoinStudio key={r.data.id} data={r.data} />;
}
