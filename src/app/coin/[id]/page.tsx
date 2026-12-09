import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { LiquidityView, LockedSupplyView, TradersView, WhalesView } from "@/components/coin/ActivityViews";
import { CoinBadge } from "@/components/coin/CoinBadge";
import { HoldersView, StatsView, VsBtcView } from "@/components/coin/CoinViews";
import { SafetyView } from "@/components/coin/SafetyView";
import { AssetView } from "@/components/today/AssetView";
import { InsightsView, NewsView } from "@/components/today/FeedViews";
import { CoinIcon } from "@/components/ui/CoinIcon";
import { Section } from "@/components/ui/Section";
import { ShareButtons } from "@/components/ui/ShareButtons";
import { serverNow } from "@/lib/clock";
import { formatAgo, formatPct, formatSignedUsd, formatUsd, networkName } from "@/lib/format";
import { readFunding } from "@/lib/market/leverage";
import { CoinNotFound, getCoinPage, type CoinPage } from "@/lib/market/data/coin";

export const dynamic = "force-dynamic";

const loadCoin = cache((id: string): Promise<CoinPage> => getCoinPage(decodeURIComponent(id)));

export async function generateMetadata({ params }: PageProps<"/coin/[id]">): Promise<Metadata> {
  const { id } = await params;
  try {
    const c = await loadCoin(id);
    return { title: `${c.name} (${c.symbol})`, description: c.takeaways.map((t) => t.text).join(" ") };
  } catch (e) {
    return { title: e instanceof CoinNotFound ? "Coin not found" : "Coin" };
  }
}

const TONE = { up: "bg-up", down: "bg-down", neutral: "bg-text-3" } as const;

export default async function CoinPageRoute({ params }: PageProps<"/coin/[id]">) {
  const { id } = await params;
  const c = await loadCoin(id).catch((e: unknown) => {
    if (e instanceof CoinNotFound) notFound();
    throw e;
  });
  const now = serverNow();
  const hasSide = Object.keys(c.vsBtc).length > 0 || c.openInterest !== null;
  const badge = <CoinBadge image={c.image} name={c.name} symbol={c.symbol} />;

  return (
    <div className="relative">
      <div className="daybreak-glow" aria-hidden />
      <div className="relative mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <header className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
          <div className="min-w-0">
            <div className="flex items-center gap-3">
              <CoinIcon src={c.image} symbol={c.symbol} size={44} />
              <div className="min-w-0">
                <h1 className="truncate text-3xl font-medium tracking-[-0.03em]">
                  {c.name} <span className="text-text-3">{c.symbol}</span>
                </h1>
                <p className="text-xs text-text-3">
                  {c.rank ? `Rank #${c.rank} by market cap` : "Unranked"}
                  {c.onchain && ` · on ${networkName(c.onchain.network)}`}
                </p>
              </div>
            </div>
            {c.categories.length > 0 && (
              <div className="mt-4 flex flex-wrap gap-1.5">
                {c.categories.map((cat) => (
                  <span key={cat} className="rounded-md border border-line bg-bg/40 px-2 py-0.5 text-[11px] text-text-2">
                    {cat}
                  </span>
                ))}
              </div>
            )}
            {c.description && <p className="mt-4 line-clamp-4 max-w-prose text-sm leading-relaxed text-text-2 sm:line-clamp-none">{c.description}</p>}
            <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-3 text-xs">
              <Link
                href={`/briefing?coin=${encodeURIComponent(c.id)}`}
                className="inline-flex items-center gap-2 rounded-lg bg-accent px-3 py-2 text-sm font-medium text-bg transition-opacity hover:opacity-90"
              >
                <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden>
                  <path d="M5 3.5v9l7-4.5z" fill="currentColor" />
                </svg>
                Make a {c.symbol} video
              </Link>
              {c.homepage && (
                <a href={c.homepage} target="_blank" rel="noopener noreferrer" className="text-text-3 underline decoration-line-strong underline-offset-2 hover:text-text">
                  Website
                </a>
              )}
              {c.twitter && (
                <a href={`https://x.com/${c.twitter}`} target="_blank" rel="noopener noreferrer" className="text-text-3 underline decoration-line-strong underline-offset-2 hover:text-text">
                  @{c.twitter}
                </a>
              )}
            </div>
          </div>
          <div className="card p-5 sm:p-6" data-share-card>
            <div className="flex items-start justify-between gap-3">
              <div>
                <CoinBadge image={c.image} name={c.name} symbol={c.symbol} size="lg" />
                <p className="eyebrow mt-4">In plain words</p>
              </div>
              <ShareButtons name={`${c.symbol} in plain words`} />
            </div>
            <ul className="mt-3 space-y-2.5">
              {c.takeaways.map((t) => (
                <li key={t.topic} className="flex gap-3 text-[15px] leading-relaxed text-text-2">
                  <span className={`mt-2 size-1.5 shrink-0 rounded-full ${TONE[t.tone]}`} aria-hidden />
                  <span>{t.text}</span>
                </li>
              ))}
            </ul>
          </div>
        </header>

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="flex min-w-0 flex-col lg:col-span-2 [&>*]:flex-1">
            <Section badge={badge} shareName={`${c.symbol} price`} eyebrow="Price" title={`${c.name} price`}>
              <AssetView asset={c.asset} />
            </Section>
          </div>
          <div className="flex min-w-0 flex-col [&>*]:flex-1">
            <Section badge={badge} shareName={`${c.symbol} key stats`} eyebrow="Key stats" title="The numbers that matter">
              <StatsView c={c} />
            </Section>
          </div>
        </div>

        {c.safety && (
          <Section
            badge={badge}
            shareName={`${c.symbol} safety check`}
            source="both"
            eyebrow="Safety check · Solana"
            title={`Can ${c.symbol} hurt you?`}
            takeaway="The common warning signs for a Solana token: who can create or freeze tokens, how much the creator holds, how spread out holders are and how much liquidity backs the price."
          >
            <SafetyView safety={c.safety} />
          </Section>
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <div className={`flex min-w-0 flex-col [&>*]:flex-1 ${hasSide ? "lg:col-span-2" : "lg:col-span-3"}`}>
            {c.holders ? (
              <Section badge={badge} shareName={`${c.symbol} holders`} source="onchain" eyebrow="Holders" title="Is the holder base growing?" takeaway="Wallets holding the token on-chain, and how much the largest ones own.">
                <HoldersView c={c} />
              </Section>
            ) : (
              <Section badge={badge} shareName={`${c.symbol} holders`} eyebrow="Holders" title="Holder data" source={false}>
                <p className="text-sm text-text-2">
                  {c.onchain
                    ? "CoinGecko has no holder data for this token yet."
                    : `${c.name} isn't a token on a smart-contract chain, so there's no on-chain holder list to track.`}
                </p>
              </Section>
            )}
          </div>
          {hasSide && (
            <div className="flex min-w-0 flex-col gap-6 [&>*]:flex-1">
              {Object.keys(c.vsBtc).length > 0 && (
                <Section badge={badge} shareName={`${c.symbol} relative`} eyebrow="Relative" title={`${c.symbol} vs Bitcoin`} takeaway="How its price moved next to Bitcoin over the same periods.">
                  <VsBtcView c={c} />
                </Section>
              )}
              {c.openInterest && (
                <Section badge={badge} shareName={`${c.symbol} futures`} eyebrow="Futures" title="Trader bets on the price">
                  <dl className="grid grid-cols-2 gap-4">
                    <div>
                      <dt className="text-[11px] text-text-3">Money in futures bets</dt>
                      <dd className="num text-xl">{formatUsd(c.openInterest.usd)}</dd>
                      {c.openInterest.change24hPct !== null && (
                        <dd className="num text-[11px] text-text-3">
                          {formatPct(c.openInterest.change24hPct)} · {formatSignedUsd(c.openInterest.usd - c.openInterest.usd / (1 + c.openInterest.change24hPct / 100))} in 24h
                        </dd>
                      )}
                    </div>
                    <div>
                      <dt className="text-[11px] text-text-3">Which way traders lean</dt>
                      <dd className="mt-0.5 text-sm leading-snug text-text">{c.openInterest.fundingRate === null ? "No data" : readFunding(c.openInterest.fundingRate)}</dd>
                      {c.openInterest.fundingRate !== null && <dd className="num text-[11px] text-text-3">funding {c.openInterest.fundingRate.toFixed(4)}% / 8h</dd>}
                    </div>
                  </dl>
                </Section>
              )}
            </div>
          )}
        </div>

        {(c.dexTrades || c.traders || c.liquidity || c.lockedSupply) && (
          <div className="grid gap-6 lg:grid-cols-2 lg:[&>*:last-child:nth-child(odd)]:col-span-2">
            {c.dexTrades && (
              <Section
                badge={badge}
                shareName={`${c.symbol} big DEX trades`}
                source="onchain"
                eyebrow="Whale moves · DEX · 24h"
                title={`Big ${c.symbol} DEX trades`}
                takeaway={`Swaps over ${formatUsd(c.dexTrades.threshold)} in ${c.symbol}'s on-chain pools. Trades on centralized exchanges aren't included.`}
              >
                {c.whales ? (
                  <WhalesView w={c.whales} now={now} />
                ) : (
                  <p className="text-sm leading-relaxed text-text-2">
                    No {c.symbol} DEX trades over {formatUsd(c.dexTrades.threshold)} in the last 24 hours.
                    {c.dexTrades.largest && (
                      <>
                        {" "}
                        The largest was a <span className={c.dexTrades.largest.kind === "buy" ? "text-up" : "text-down"}>{formatUsd(c.dexTrades.largest.usd)} {c.dexTrades.largest.kind}</span>, {formatAgo(c.dexTrades.largest.at, now)}.
                      </>
                    )}
                  </p>
                )}
              </Section>
            )}
            {c.traders && (
              <Section badge={badge} shareName={`${c.symbol} smart money`} source="onchain" eyebrow="Smart money" title={`Who made the most trading ${c.symbol}`} takeaway="The wallets with the biggest realized profit on this token, all time.">
                <TradersView t={c.traders} symbol={c.symbol} />
              </Section>
            )}
            {c.liquidity && (
              <Section badge={badge} shareName={`${c.symbol} liquidity`} source="onchain" eyebrow="Liquidity" title={`How easy ${c.symbol} is to trade`} takeaway="Money sitting in on-chain trading pools. Less of it means big trades move the price more.">
                <LiquidityView l={c.liquidity} />
              </Section>
            )}
            {c.lockedSupply && (
              <Section badge={badge} shareName={`${c.symbol} locked supply`} eyebrow="Locked supply" title={`Who holds the ${c.symbol} not yet circulating`} takeaway="Team, investor and reserve wallets that CoinGecko has labelled. Coins released from them add to supply.">
                <LockedSupplyView s={c.lockedSupply} symbol={c.symbol} />
              </Section>
            )}
          </div>
        )}

        <div className="grid gap-6 lg:grid-cols-2">
          <Section badge={badge} shareName={`${c.symbol} ai insights`} eyebrow="AI insights" title={`What's driving ${c.symbol}`} takeaway="CoinGecko's AI-written notes on this coin.">
            {c.insights.length ? (
              <InsightsView items={c.insights.map((i) => ({ ...i, coins: [] }))} now={now} />
            ) : (
              <p className="text-sm text-text-2">No recent AI insights for this coin.</p>
            )}
          </Section>
          <Section badge={badge} shareName={`${c.symbol} news`} eyebrow="News" title={`${c.symbol} in the news`}>
            {c.news.length ? <NewsView items={c.news} now={now} /> : <p className="text-sm text-text-2">No recent news for this coin.</p>}
          </Section>
        </div>
      </div>
    </div>
  );
}
