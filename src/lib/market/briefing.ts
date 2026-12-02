import type { BriefingData } from "../../video/schema";
import { formatPct, formatSignedUsd } from "../format";
import type { AssetDetail, Overview } from "./data/overview";
import type { Leverage, Movers, TradfiAsset } from "./data/sections";
import type { DigestLine } from "./digest";
import { attentionShares, type FlowsResult } from "./flows";
import type { FearGreed } from "./sentiment";

export interface BriefingInputs {
  now: number;
  overview: Overview | null;
  bitcoin: AssetDetail | null;
  sentiment: FearGreed | null;
  leverage: Leverage | null;
  flows: FlowsResult | null;
  movers: Movers | null;
  tradfi: TradfiAsset[] | null;
  digest: DigestLine[];
}

/** Narratives in the mindshare scene: the heavyweights are left out so sectors are visible. */
const NOT_NARRATIVES = new Set(["bitcoin", "ethereum", "layer-1"]);

/**
 * Turns the day's loaded data into the briefing video's props. Pure: no fetching, no clock.
 * A topic whose data is missing becomes null and is skipped by the video.
 */
export function buildBriefing(i: BriefingInputs): BriefingData {
  const date = new Date(i.now).toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
  const o = i.overview;
  const b = i.bitcoin;

  const flowsRows =
    i.flows?.buckets
      .filter((x) => x.id !== "stablecoins" && x.change["1D"])
      .map((x) => ({ id: x.id, label: x.label, value: x.change["1D"]!.pct, sub: formatSignedUsd(x.change["1D"]!.abs) }))
      .sort((a, b) => b.value - a.value) ?? [];

  const attention = i.flows ? attentionShares(i.flows.buckets, (id) => !NOT_NARRATIVES.has(id), "1D") : [];

  return {
    date,
    generatedAt: i.now,
    headline: i.digest[0]?.text ?? "Today in crypto",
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
  };
}
