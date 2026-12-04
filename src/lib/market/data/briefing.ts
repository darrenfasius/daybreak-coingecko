import "server-only";
import type { BriefingData } from "../../../video/schema";
import { buildBriefing } from "../briefing";
import { buildDigest } from "../digest";
import { getFlows } from "./flows";
import { getAssetDetail, getOverview } from "./overview";
import { getUnusual } from "./unusual";
import { getWhaleWatch } from "./whales";
import { getInsightsAndNews, getLeverage, getMovers, getNewlyListed, getSentiment, getTradfi, getTreasuries, getTrendingSearches } from "./sections";

async function safe<T>(name: string, fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch (e) {
    console.error(`[briefing] ${name} failed:`, e);
    return null;
  }
}

export async function getBriefingData(now: number): Promise<BriefingData> {
  const [overview, bitcoin, sentiment, leverage, flows, movers, tradfi, whales, trending, newcoins, treasuries, insights, unusual] = await Promise.all([
    safe("overview", getOverview),
    safe("bitcoin", () => getAssetDetail("bitcoin")),
    safe("sentiment", getSentiment),
    safe("leverage", getLeverage),
    safe("flows", getFlows),
    safe("movers", getMovers),
    safe("tradfi", getTradfi),
    safe("whales", getWhaleWatch),
    safe("trending", getTrendingSearches),
    safe("newcoins", getNewlyListed),
    safe("treasuries", getTreasuries),
    safe("insights", getInsightsAndNews),
    safe("unusual", getUnusual),
  ]);
  const digest = buildDigest({
    market: overview?.change["1D"] ? { totalMarketCap: overview.totalMarketCap, changePct: overview.change["1D"].pct } : undefined,
  });
  return buildBriefing({ now, overview, bitcoin, sentiment, leverage, flows, movers, tradfi, whales, trending, newcoins, treasuries, insights, unusual, digest });
}
