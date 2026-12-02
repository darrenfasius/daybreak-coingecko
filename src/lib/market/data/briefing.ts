import "server-only";
import type { BriefingData } from "../../../video/schema";
import { buildBriefing } from "../briefing";
import { buildDigest } from "../digest";
import { getFlows } from "./flows";
import { getAssetDetail, getOverview } from "./overview";
import { getLeverage, getMovers, getSentiment, getTradfi } from "./sections";

async function safe<T>(name: string, fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch (e) {
    console.error(`[briefing] ${name} failed:`, e);
    return null;
  }
}

/** Today's briefing props, from the same cached loaders as the Today page. */
export async function getBriefingData(now: number): Promise<BriefingData> {
  const [overview, bitcoin, sentiment, leverage, flows, movers, tradfi] = await Promise.all([
    safe("overview", getOverview),
    safe("bitcoin", () => getAssetDetail("bitcoin")),
    safe("sentiment", getSentiment),
    safe("leverage", getLeverage),
    safe("flows", getFlows),
    safe("movers", getMovers),
    safe("tradfi", getTradfi),
  ]);
  const digest = buildDigest({
    market: overview?.change["1D"] ? { totalMarketCap: overview.totalMarketCap, changePct: overview.change["1D"].pct } : undefined,
  });
  return buildBriefing({ now, overview, bitcoin, sentiment, leverage, flows, movers, tradfi, digest });
}
