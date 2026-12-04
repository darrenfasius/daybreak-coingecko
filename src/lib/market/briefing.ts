import type { BriefingData } from "../../video/schema";
import { formatPct, formatSignedUsd } from "../format";
import type { AssetDetail, Overview } from "./data/overview";
import { proxiedImage } from "../images";
import type { WhaleWatch } from "./activity";
import type { InsightItem, Leverage, Movers, NewCoin, NewsItem, TradfiAsset, Treasury, Trending } from "./data/sections";
import type { DigestLine } from "./digest";
import { attentionShares, type FlowsResult } from "./flows";
import type { FearGreed } from "./sentiment";
import type { UnusualToday } from "./unusual";

export interface BriefingInputs {
  now: number;
  overview: Overview | null;
  bitcoin: AssetDetail | null;
  sentiment: FearGreed | null;
  leverage: Leverage | null;
  flows: FlowsResult | null;
  movers: Movers | null;
  tradfi: TradfiAsset[] | null;
  whales?: WhaleWatch | null;
  trending?: Trending | null;
  newcoins?: NewCoin[] | null;
  treasuries?: Treasury[] | null;
  insights?: { insights: InsightItem[]; news: NewsItem[] } | null;
  unusual?: UnusualToday | null;
  digest: DigestLine[];
}

const HOUR = 3_600_000;
const VIDEO_UNUSUAL_ITEMS = 3;

const NOT_NARRATIVES = new Set(["bitcoin", "ethereum", "layer-1"]);

export function buildBriefing(i: BriefingInputs): BriefingData {
  const date = new Date(i.now).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const o = i.overview;
  const b = i.bitcoin;

  const flowsRows =
    i.flows?.buckets
      .filter((x) => x.id !== "stablecoins" && x.change["1D"])
      .map((x) => ({ id: x.id, label: x.label, value: x.change["1D"]!.pct, sub: formatSignedUsd(x.change["1D"]!.abs) }))
      .sort((a, b) => b.value - a.value) ?? [];

  const trendingRows = (i.trending?.coins ?? [])
    .filter((c) => c.change24h !== null && Number.isFinite(c.change24h))
    .slice(0, 5)
    .map((c) => ({ id: c.id, label: c.symbol, sub: c.name, value: c.change24h!, image: proxiedImage(c.image) }));

  const newRows = (i.newcoins ?? []).slice(0, 4).map((c) => ({
    id: c.id,
    label: c.symbol,
    name: c.name,
    image: proxiedImage(c.image),
    price: c.price,
    change24h: c.change24h,
    ageHours: Math.max(0, (i.now - c.listedAt) / HOUR),
  }));

  const treasuryRows = (i.treasuries ?? []).map((t) => ({
    id: t.coin,
    label: t.symbol,
    valueUsd: t.totalValueUsd,
    shareOfSupply: t.shareOfSupply,
    added: t.activity.added,
    reduced: t.activity.reduced,
    unchanged: t.activity.unchanged,
    netAdded: t.activity.netAdded,
  }));

  const attention = i.flows ? attentionShares(i.flows.buckets, (id) => !NOT_NARRATIVES.has(id), "1D") : [];

  return {
    date,
    generatedAt: i.now,
    headline: i.digest[0]?.text ?? "Today in crypto",
    unusual: i.unusual?.items.length
      ? { items: i.unusual.items.slice(0, VIDEO_UNUSUAL_ITEMS).map((x) => ({ id: x.id, kind: x.kind, tone: x.tone, headline: x.headline, detail: x.detail })) }
      : null,
    market:
      o && o.change["1D"]
        ? {
            totalMarketCap: o.totalMarketCap,
            changePct: o.change["1D"].pct,
            changeAbs: o.change["1D"].abs,
            chart: o.chart["1D"],
            btcDominance: o.dominance.btc,
            volume24h: o.totalVolume,
          }
        : null,
    bitcoin:
      b && b.change["1D"] && b.chart["1D"].length > 1
        ? {
            price: b.price,
            changePct: b.change["1D"].pct,
            chart: b.chart["1D"],
            rangeLow: Math.min(...b.chart["1D"].map((p) => p[1])),
            rangeHigh: Math.max(...b.chart["1D"].map((p) => p[1])),
          }
        : null,
    sentiment: i.sentiment
      ? {
          value: i.sentiment.value,
          label: i.sentiment.label,
          weekAgo: i.sentiment.compare["1W"]?.from ?? null,
          weekAgoLabel: i.sentiment.compare["1W"]?.label ?? null,
        }
      : null,
    leverage: i.leverage
      ? {
          headline: i.leverage.headline.headline,
          detail: i.leverage.headline.detail,
          openInterest: i.leverage.total,
          oiChangePct: i.leverage.change24hPct,
          state: i.leverage.headline.state,
        }
      : null,
    flows: flowsRows.length >= 2 ? { rows: [...flowsRows.slice(0, 3), ...flowsRows.slice(-3)].filter((r, k, a) => a.findIndex((x) => x.id === r.id) === k), stablecoinChange: i.flows?.buckets.find((x) => x.id === "stablecoins")?.change["1D"]?.abs ?? null } : null,
    mindshare:
      attention.length >= 2
        ? {
            rows: attention.slice(0, 6).map((a) => ({
              id: a.id,
              label: a.label,
              value: a.share * 100,
              delta: a.deltaPts,
              sub: a.deltaPts === undefined ? undefined : `${a.deltaPts >= 0 ? "+" : "-"}${Math.abs(a.deltaPts).toFixed(1)} pts`,
            })),
          }
        : null,
    movers: i.movers && i.movers["1D"].gainers.length && i.movers["1D"].losers.length
      ? {
          gainers: i.movers["1D"].gainers.slice(0, 3).map((m) => ({ id: m.id, label: m.symbol.toUpperCase(), value: m.changePct, sub: m.name })),
          losers: i.movers["1D"].losers.slice(0, 3).map((m) => ({ id: m.id, label: m.symbol.toUpperCase(), value: m.changePct, sub: m.name })),
        }
      : null,
    tradfi:
      i.tradfi && i.tradfi.filter((a) => a.change["1D"] !== undefined).length >= 3
        ? {
            rows: i.tradfi
              .filter((a) => a.change["1D"] !== undefined)
              .sort((a, b) => b.change["1D"]! - a.change["1D"]!)
              .map((a) => ({ id: a.id, label: a.label, value: a.change["1D"]!, kind: a.kind, sub: formatPct(a.change["1D"]!) })),
          }
        : null,
    whales: i.whales && i.whales.rows.some((r) => r.active)
      ? {
          lead: i.whales.lead,
          rows: i.whales.rows.filter((r) => r.active).slice(0, 6).map((r) => ({ id: r.id, label: r.symbol, image: proxiedImage(r.image), net: r.net, buys: r.buys.count, sells: r.sells.count })),
          biggest: i.whales.biggest ? { label: i.whales.biggest.symbol, kind: i.whales.biggest.kind, usd: i.whales.biggest.usd } : null,
        }
      : null,
    trending: trendingRows.length >= 3 ? { rows: trendingRows } : null,
    newcoins: newRows.length >= 2 ? { rows: newRows } : null,
    treasuries: treasuryRows.length ? { rows: treasuryRows } : null,
    insights:
      i.insights && (i.insights.insights.length || i.insights.news.length)
        ? {
            items: i.insights.insights.slice(0, 2).map((x) => ({ title: x.title, description: x.description })),
            news: i.insights.news.slice(0, 3).map((x) => ({ title: x.title, source: x.source })),
          }
        : null,
  };
}
