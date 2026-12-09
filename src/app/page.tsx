import { Suspense, type ReactNode } from "react";
import { AssetView } from "@/components/today/AssetView";
import { MindshareView } from "@/components/today/MindshareView";
import { TrendingView } from "@/components/today/TrendingView";
import { InsightsView, NewListingsView, NewsView } from "@/components/today/FeedViews";
import { FlowsView } from "@/components/today/FlowsView";
import { HeroView } from "@/components/today/HeroView";
import { HeroSkeleton, PulseSkeleton } from "@/components/today/TodaySkeletons";
import { LeverageView } from "@/components/today/LeverageView";
import { MoversView } from "@/components/today/MoversView";
import { SentimentView } from "@/components/today/SentimentView";
import { TickerView } from "@/components/today/TickerView";
import { PulseView } from "@/components/today/PulseView";
import { StablecoinsView } from "@/components/today/StablecoinsView";
import { SolanaScreenView } from "@/components/today/SolanaScreenView";
import { WhaleWatchView } from "@/components/today/WhaleWatchView";
import { JumpNav } from "@/components/shell/JumpNav";
import { CoinLookup } from "@/components/search/CoinLookup";
import { TradfiView } from "@/components/today/TradfiView";
import { TreasuryView } from "@/components/today/TreasuryView";
import { UnusualView } from "@/components/today/UnusualView";
import { Section, SectionError, SectionSkeleton } from "@/components/ui/Section";
import { serverNow } from "@/lib/clock";
import { getFlows } from "@/lib/market/data/flows";
import { getUnusual } from "@/lib/market/data/unusual";
import { getAssetDetail, getOverview, getPulse, getTicker } from "@/lib/market/data/overview";
import {
  getInsightsAndNews,
  getLeverage,
  getMovers,
  getNewlyListed,
  getSentiment,
  getTradfi,
  getTreasuries,
  getTrendingSearches,
} from "@/lib/market/data/sections";
import { buildDigest } from "@/lib/market/digest";
import { buildStablecoins } from "@/lib/market/stablecoins";
import { getSolanaScreen } from "@/lib/market/data/solana-screen";
import { getWhaleWatch } from "@/lib/market/data/whales";

export const dynamic = "force-dynamic";

async function safe<T>(name: string, fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch (e) {
    console.error(`[today] ${name} failed:`, e);
    return null;
  }
}

const JUMP = [
  { id: "overview", label: "Overview" },
  { id: "unusual", label: "Unusual today" },
  { id: "bitcoin", label: "Bitcoin" },
  { id: "sentiment", label: "Sentiment" },
  { id: "leverage", label: "Leverage" },
  { id: "mindshare", label: "Mindshare" },
  { id: "flows", label: "Money flows" },
  { id: "stablecoins", label: "Stablecoins" },
  { id: "tradfi", label: "Crypto vs TradFi" },
  { id: "movers", label: "Movers" },
  { id: "whales", label: "Whale watch" },
  { id: "solana-new", label: "New on Solana" },
  { id: "treasuries", label: "Treasuries" },
  { id: "news", label: "News" },
];

export default function TodayPage() {
  return (
    <>
      <Suspense fallback={<div className="h-[33px] border-b border-line bg-surface/60" />}>
        <Ticker />
      </Suspense>
      <div className="relative">
        <div className="daybreak-glow" aria-hidden />
        <div className="relative mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
          <div id="overview" className="scroll-mt-28 space-y-6">
            <Suspense fallback={<HeroSkeleton />}>
              <Hero />
            </Suspense>
            <Suspense fallback={<PulseSkeleton />}>
              <Pulse />
            </Suspense>
          </div>

          <CoinLookup />

          <JumpNav items={JUMP} />

          <Slot height={300} mobileHeight={413}>
            <Unusual />
          </Slot>

          <div className="grid gap-6 lg:grid-cols-3">
            <Slot height={920} mobileHeight={663}>
              <Bitcoin />
            </Slot>
            <Slot height={920} mobileHeight={640}>
              <Sentiment />
            </Slot>
            <Slot height={920} mobileHeight={1012}>
              <LeverageSection />
            </Slot>
          </div>

          <Slot height={860} mobileHeight={1609}>
            <Mindshare />
          </Slot>

          <div className="grid gap-6 lg:grid-cols-3">
            <Slot className="lg:col-span-2" height={1030} mobileHeight={1270}>
              <Flows />
            </Slot>
            <Slot height={1030} mobileHeight={617}>
              <Trending />
            </Slot>
          </div>

          <Slot height={950} mobileHeight={1726}>
            <Stablecoins />
          </Slot>

          <Slot height={600} mobileHeight={1104}>
            <Tradfi />
          </Slot>

          <div className="grid gap-6 lg:grid-cols-3">
            <Slot className="lg:col-span-2" height={740} mobileHeight={952}>
              <MoversSection />
            </Slot>
            <Slot height={740} mobileHeight={733}>
              <NewListings />
            </Slot>
          </div>

          <Slot height={870} mobileHeight={1193}>
            <WhaleWatchSection />
          </Slot>

          <Slot height={1340} mobileHeight={2870}>
            <SolanaScreenSection />
          </Slot>

          <div className="grid gap-6 lg:grid-cols-3">
            <Slot className="lg:col-span-2" height={800} mobileHeight={921}>
              <Treasuries />
            </Slot>
            <Slot height={800} mobileHeight={819}>
              <Insights />
            </Slot>
          </div>

          <Slot height={360} mobileHeight={808}>
            <News />
          </Slot>
        </div>
      </div>
    </>
  );
}

function Slot({ children, className = "", height = 380, mobileHeight = height }: { children: ReactNode; className?: string; height?: number; mobileHeight?: number }) {
  return (
    <div className={`flex min-w-0 flex-col [&>*]:min-w-0 [&>*]:flex-1 ${className}`}>
      <Suspense fallback={<SectionSkeleton height={height} mobileHeight={mobileHeight} />}>
        <div className="appear flex min-w-0 flex-col [&>*]:min-w-0 [&>*]:flex-1">{children}</div>
      </Suspense>
    </div>
  );
}

async function Ticker() {
  const items = await safe("ticker", getTicker);
  return items?.length ? <TickerView items={items} /> : null;
}

async function Hero() {
  const [overview, bitcoin, sentiment, leverage, flows] = await Promise.all([
    safe("overview", getOverview),
    safe("bitcoin", () => getAssetDetail("bitcoin")),
    safe("sentiment", getSentiment),
    safe("leverage", getLeverage),
    safe("flows", getFlows),
  ]);
  if (!overview) return <SectionError title="Market overview" />;
  const digest = buildDigest({
    market: overview.change["1D"] ? { totalMarketCap: overview.totalMarketCap, changePct: overview.change["1D"].pct } : undefined,
    bitcoin: bitcoin?.change["1D"] ? { price: bitcoin.price, changePct: bitcoin.change["1D"].pct } : undefined,
    sentiment: sentiment
      ? { value: sentiment.value, label: sentiment.label, weekAgo: sentiment.compare["1W"]?.from, weekAgoLabel: sentiment.compare["1W"]?.label }
      : undefined,
    leverage: leverage ? { reading: leverage.headline, oiChangePct: leverage.change24hPct } : undefined,
    flows: flows ? { buckets: flows.buckets, period: "1D" } : undefined,
  });
  const dateLabel = new Date(overview.updatedAt).toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
    timeZone: "UTC",
  });
  return <HeroView overview={overview} digest={digest} dateLabel={dateLabel} />;
}

async function Pulse() {
  const items = await safe("pulse", getPulse);
  return items?.length ? <PulseView items={items} /> : null;
}

async function Bitcoin() {
  const btc = await safe("bitcoin", () => getAssetDetail("bitcoin"));
  if (!btc) return <SectionError title="Bitcoin" />;
  return (
    <Section id="bitcoin" eyebrow="Bitcoin" title="Bitcoin price" takeaway="The asset that sets the tone for the rest of the market.">
      <AssetView asset={btc} linked />
    </Section>
  );
}

async function Sentiment() {
  const fg = await safe("sentiment", getSentiment);
  if (!fg) return <SectionError title="Sentiment" />;
  return (
    <Section id="sentiment" eyebrow="Sentiment" title="Fear & Greed" takeaway={fg.summary}>
      <SentimentView fg={fg} />
    </Section>
  );
}

async function LeverageSection() {
  const lev = await safe("leverage", getLeverage);
  if (!lev) return <SectionError title="Leverage" />;
  return (
    <Section
      id="leverage"
      eyebrow="Leverage"
      title={lev.headline.headline}
      takeaway={lev.headline.detail}
    >
      <LeverageView data={lev} />
    </Section>
  );
}

async function Flows() {
  const flows = await safe("flows", getFlows);
  if (!flows) return <SectionError title="Money flows" />;
  return (
    <Section id="flows" eyebrow="Money flows" title="Where value is moving" takeaway="Which parts of the market gained or lost value, and how their share of the market changed.">
      <FlowsView flows={flows} />
    </Section>
  );
}

async function Stablecoins() {
  const flows = await safe("flows", getFlows);
  const bucket = flows?.buckets.find((b) => b.id === "stablecoins");
  const data = bucket ? buildStablecoins(bucket) : null;
  if (!data) return <SectionError title="Stablecoins" />;
  return (
    <Section id="stablecoins" eyebrow="Stablecoins" title="Is cash coming into crypto?" takeaway="Stablecoin supply grows when new dollars are minted to buy crypto, and shrinks when they are redeemed.">
      <StablecoinsView data={data} />
    </Section>
  );
}

async function Unusual() {
  const data = await safe("unusual", getUnusual);
  if (!data) return <SectionError title="What's unusual today" />;
  return (
    <Section
      id="unusual"
      eyebrow="Unusual today"
      title="What's unusual today"
      takeaway="Moves that stand out against each market's own last month, like a narrative rallying while Bitcoin falls."
    >
      <UnusualView data={data} />
    </Section>
  );
}

async function Mindshare() {
  const [main, top20] = await Promise.all([safe("flows", () => getFlows("main")), safe("narratives", () => getFlows("top20"))]);
  if (!main && !top20) return <SectionError title="Narrative mindshare" />;
  return (
    <Section
      id="mindshare"
      eyebrow="Narrative mindshare"
      title="Which narratives have the market's attention"
      takeaway="Every sector and its top coins, sized by how much they're traded and colored by how they moved."
    >
      <MindshareView sets={{ main, top20 }} />
    </Section>
  );
}

async function Trending() {
  const trending = await safe("trending", getTrendingSearches);
  if (!trending) return <SectionError title="Trending searches" />;
  return (
    <Section eyebrow="Trending" title="What people are searching for" takeaway="The most-searched coins and sectors on CoinGecko in the last 24 hours.">
      <TrendingView trending={trending} />
    </Section>
  );
}

async function Tradfi() {
  const assets = await safe("tradfi", getTradfi);
  if (!assets?.length) return <SectionError title="Crypto vs stocks & commodities" />;
  return (
    <Section id="tradfi" eyebrow="Cross-market" title="Crypto vs stocks & commodities" takeaway="Performance of each asset from the start of the period, on one scale.">
      <TradfiView assets={assets} />
    </Section>
  );
}

async function NewListings() {
  const [coins, now] = [await safe("new coins", () => getNewlyListed(10)), serverNow()];
  if (!coins) return <SectionError title="New listings" />;
  return (
    <Section eyebrow="New listings" title="Just listed on CoinGecko" takeaway="The newest coins already trading with at least $50k of volume.">
      {coins.length ? <NewListingsView coins={coins} now={now} /> : <p className="text-sm text-text-3">No new listings with real volume yet today.</p>}
    </Section>
  );
}

async function MoversSection() {
  const movers = await safe("movers", getMovers);
  if (!movers) return <SectionError title="Top movers" />;
  return (
    <Section id="movers" eyebrow="Movers" title="Biggest moves" takeaway="Largest gains and drops among the top 1,000 coins.">
      <MoversView movers={movers} />
    </Section>
  );
}

async function WhaleWatchSection() {
  const [w, now] = [await safe("whales", getWhaleWatch), serverNow()];
  if (!w) return <SectionError title="Whale watch" />;
  return (
    <Section
      id="whales"
      source="both"
      eyebrow="Whale watch · Solana DEXs · 24h"
      title="Big DEX trades on Solana"
      takeaway="Swaps over $10,000 in Solana's on-chain pools for the 8 tokens with the most DEX trading, and which side won."
    >
      <WhaleWatchView w={w} now={now} />
    </Section>
  );
}

async function SolanaScreenSection() {
  const screen = await safe("solana-screen", getSolanaScreen);
  if (!screen) return <SectionError title="New on Solana" />;
  return (
    <Section
      id="solana-new"
      source="both"
      eyebrow="New on Solana · screened · 24h"
      title="Which new Solana tokens show warning signs?"
      takeaway="The busiest new tokens and the trending ones, each run through the same safety checks as a coin page, with the reasons shown."
    >
      <SolanaScreenView screen={screen} />
    </Section>
  );
}

async function Insights() {
  const [data, now] = [await safe("insights", getInsightsAndNews), serverNow()];
  if (!data) return <SectionError title="AI insights" />;
  return (
    <Section eyebrow="AI insights" title="Why things are moving" takeaway="CoinGecko's AI-written notes on what's driving individual coins.">
      <InsightsView items={data.insights} now={now} />
    </Section>
  );
}

async function News() {
  const [data, now] = [await safe("news", getInsightsAndNews), serverNow()];
  if (!data) return <SectionError title="News" />;
  return (
    <Section id="news" eyebrow="News" title="Latest headlines">
      <NewsView items={data.news} now={now} />
    </Section>
  );
}

async function Treasuries() {
  const [t, now] = [await safe("treasuries", getTreasuries), serverNow()];
  if (!t?.length) return <SectionError title="Public treasuries" />;
  return (
    <Section id="treasuries" eyebrow="Treasuries" title="The biggest crypto portfolios" takeaway="Public companies and governments holding crypto, and how their holdings compare with what they paid.">
      <TreasuryView treasuries={t} now={now} />
    </Section>
  );
}
