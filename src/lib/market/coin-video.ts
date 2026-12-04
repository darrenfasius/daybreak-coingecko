import type { CoinVideoData } from "../../video/coin-schema";
import { proxiedImage } from "../images";
import type { CoinPage } from "./data/coin";
import { compareToBtc, sharedWords, significantShared, type SharedHolders } from "./coin";
import { readFunding } from "./leverage";
import { PERIODS } from "./series";

function sharedFor(shared: SharedHolders | null): { share: number; words: string } | null {
  const s = significantShared(shared);
  return s ? { share: s.share, words: sharedWords(s.kinds) } : null;
}

const shortAddr = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
const PERIOD_LABEL = { "1D": "24 hours", "1W": "7 days", "1M": "30 days" } as const;

export function buildCoinVideo(c: CoinPage, now: number): CoinVideoData {
  const date = new Date(now).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const week = c.asset.chart["1W"];
  const h = c.holders;
  const headlinePeriod = c.vsBtc["1W"] ? "1W" : c.vsBtc["1M"] ? "1M" : c.vsBtc["1D"] ? "1D" : undefined;
  const vsRows = PERIODS.filter((p) => c.vsBtc[p]).map((p) => ({ period: PERIOD_LABEL[p], coin: c.vsBtc[p]!.coin, btc: c.vsBtc[p]!.btc }));

  return {
    date,
    generatedAt: now,
    id: c.id,
    name: c.name,
    symbol: c.symbol,
    image: proxiedImage(c.image),
    rank: c.rank,
    takeaways: c.takeaways.map((t) => t.text),
    price:
      week.length > 1
        ? {
            price: c.asset.price,
            change24hPct: c.asset.change["1D"]?.pct ?? null,
            change7dPct: c.asset.change["1W"]?.pct ?? c.stats.change["7d"],
            chart: week,
            athChangePct: c.stats.athChangePct,
            marketCap: c.stats.marketCap,
          }
        : null,
    holders: h && h.now !== null && h.series.length > 1 ? { now: h.now, change7dPct: h.change7dPct, change30dPct: h.change30dPct, chart: h.series } : null,
    owners:
      h && h.top10Share !== null && h.top.length
        ? {
            top10Share: h.top10Share,
            shared: sharedFor(h.top10Shared),
            top: h.top.slice(0, 5).map((t) => ({ label: t.label ?? shortAddr(t.address), pct: t.percentage })),
          }
        : null,
    traders: c.traders
      ? {
          count: c.traders.count,
          totalProfit: c.traders.totalProfit,
          bought: c.traders.bought,
          sold: c.traders.sold,
          habit: c.traders.tone === "down" ? "selling" : c.traders.tone === "up" ? "adding" : "even",
          top: c.traders.rows.slice(0, 4).map((r) => ({ who: r.who, profit: r.profit })),
        }
      : null,
    vsbtc: headlinePeriod ? { headline: compareToBtc(c.symbol, c.vsBtc[headlinePeriod]!.coin, c.vsBtc[headlinePeriod]!.btc, headlinePeriod), rows: vsRows } : null,
    futures:
      c.openInterest && c.openInterest.usd > 0
        ? { openInterest: c.openInterest.usd, change24hPct: c.openInterest.change24hPct, lean: c.openInterest.fundingRate === null ? null : readFunding(c.openInterest.fundingRate) || null }
        : null,
    insight: c.insights[0] ? { title: c.insights[0].title, description: c.insights[0].description } : null,
    news: c.news.length ? { items: c.news.slice(0, 3).map((n) => ({ title: n.title, source: n.source })) } : null,
  };
}
