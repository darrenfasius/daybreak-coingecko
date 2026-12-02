import { Suspense, type ReactNode } from "react";
import { AssetView } from "@/components/today/AssetView";
import { AttentionView } from "@/components/today/AttentionView";
import { InsightsView, NewListingsView, NewsView } from "@/components/today/FeedViews";
import { FlowsView } from "@/components/today/FlowsView";
import { HeroView } from "@/components/today/HeroView";
import { LeverageView } from "@/components/today/LeverageView";
import { MoversView } from "@/components/today/MoversView";
import { SentimentView } from "@/components/today/SentimentView";
import { TickerView } from "@/components/today/TickerView";
import { TradfiView } from "@/components/today/TradfiView";
import { TreasuryView } from "@/components/today/TreasuryView";
import { Section, SectionError, SectionSkeleton } from "@/components/ui/Section";
import { serverNow } from "@/lib/clock";
import { getFlows } from "@/lib/market/data/flows";
import { getAssetDetail, getOverview, getTicker } from "@/lib/market/data/overview";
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

export const dynamic = "force-dynamic";

/** Runs a loader; on failure logs it and returns null so one bad source can't break the page. */
async function safe<T>(name: string, fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch (e) {
    console.error(`[today] ${name} failed:`, e);
    return null;
  }
}

export default function TodayPage() {
  return (
    <>
      <Suspense fallback={<div className="h-[33px] border-b border-line bg-surface/60" />}>
        <Ticker />
      </Suspense>
      <div className="mx-auto w-full max-w-7xl space-y-6 px-4 py-8 sm:px-6 sm:py-10">
        <Suspense fallback={<SectionSkeleton height={420} />}>
          <Hero />
        </Suspense>

        <div className="grid gap-6 lg:grid-cols-3">
          <Slot>
            <Bitcoin />
          </Slot>
          <Slot>
            <Sentiment />
          </Slot>
          <Slot>
            <LeverageSection />
          </Slot>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Slot className="lg:col-span-2" height={560}>
            <Flows />
          </Slot>
          <Slot height={560}>
            <Attention />
          </Slot>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Slot className="lg:col-span-2" height={420}>
            <Tradfi />
          </Slot>
          <Slot height={420}>
            <NewListings />
          </Slot>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Slot className="lg:col-span-2" height={420}>
            <MoversSection />
          </Slot>
          <Slot height={420}>
            <Insights />
          </Slot>
        </div>

        <div className="grid gap-6 lg:grid-cols-3">
          <Slot className="lg:col-span-2" height={460}>
            <Treasuries />
          </Slot>
          <Slot height={460}>
            <News />
          </Slot>
        </div>
      </div>
    </>
  );
}

function Slot({ children, className = "", height = 380 }: { children: ReactNode; className?: string; height?: number }) {
  return (
    <div className={`flex min-w-0 flex-col [&>*]:min-w-0 [&>*]:flex-1 ${className}`}>
      <Suspense fallback={<SectionSkeleton height={height} />}>{children}</Suspense>
    </div>
  );
}

// ---------------------------------------------------------------- sections (server)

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
    market: { totalMarketCap: overview.totalMarketCap, changePct: overview.change["1D"]?.pct ?? 0 },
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

async function Bitcoin() {
  const btc = await safe("bitcoin", () => getAssetDetail("bitcoin"));
  if (!btc) return <SectionError title="Bitcoin" />;
  return (
    <Section eyebrow="Bitcoin" title="Bitcoin price" takeaway="The asset that sets the tone for the rest of the market.">
      <AssetView asset={btc} />
    </Section>
  );
}

async function Sentiment() {
  const fg = await safe("sentiment", getSentiment);
  if (!fg) return <SectionError title="Sentiment" />;
  return (
    <Section eyebrow="Sentiment" title="Fear & Greed" takeaway={fg.summary}>
      <SentimentView fg={fg} />
    </Section>
  );
}

async function LeverageSection() {
  const lev = await safe("leverage", getLeverage);
  if (!lev) return <SectionError title="Leverage" />;
  return (
    <Section eyebrow="Leverage" title="Futures positioning" takeaway="Are traders adding leveraged bets or getting forced out?">
      <LeverageView data={lev} />
    </Section>
  );
}

async function Flows() {
  const flows = await safe("flows", getFlows);
  if (!flows) return <SectionError title="Money flows" />;
  return (
    <Section eyebrow="Money flows" title="Where value is moving" takeaway="Which parts of the market gained or lost value, and how their share of the market changed.">
      <FlowsView flows={flows} />
    </Section>
  );
}

async function Attention() {
  const [flows, trending] = await Promise.all([safe("flows", getFlows), safe("trending", getTrendingSearches)]);
  if (!flows && !trending) return <SectionError title="Mindshare" />;
  return (
    <Section eyebrow="Mindshare" title="What has the market's attention" takeaway="Where trading activity is concentrated, and what people are searching for.">
      <AttentionView flows={flows} trending={trending} />
    </Section>
  );
}

async function Tradfi() {
  const assets = await safe("tradfi", getTradfi);
  if (!assets?.length) return <SectionError title="Crypto vs stocks & commodities" />;
  return (
    <Section eyebrow="Cross-market" title="Crypto vs stocks & commodities" takeaway="Performance of each asset from the start of the period, on one scale.">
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
    <Section eyebrow="Movers" title="Biggest moves" takeaway="Largest gains and drops among the top 1,000 coins.">
      <MoversView movers={movers} />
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
    <Section eyebrow="News" title="Latest headlines">
      <NewsView items={data.news} now={now} />
    </Section>
  );
}

async function Treasuries() {
  const t = await safe("treasuries", getTreasuries);
  if (!t?.length) return <SectionError title="Public treasuries" />;
  return (
    <Section eyebrow="Treasuries" title="The biggest crypto portfolios" takeaway="Public companies and governments holding crypto, and how their holdings compare with what they paid.">
      <TreasuryView treasuries={t} />
    </Section>
  );
}
