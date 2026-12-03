import "server-only";
import { getCoinChart, getCoinMarkets, type CoinMarket } from "../../coingecko/market";
import { mapLimit } from "../../concurrency";
import { cachedJson } from "../cache";
import { assignMembers, BUCKETS, computeFlows, EXCLUDED_CATEGORIES, type BucketInput, type FlowsResult } from "../flows";
import { clean } from "../series";

const FLOWS_TTL = 30 * 60;

/** Money flows across the market. ~120 API calls when cold, then served from cache for 30 minutes. */
export function getFlows(): Promise<FlowsResult> {
  return cachedJson("flows:v5", FLOWS_TTL, computeFlowsLive);
}

async function computeFlowsLive(): Promise<FlowsResult> {
  // 1. Coins that are copies of other coins (wrapped, bridged, staked) never count.
  const excludedLists = await mapLimit(EXCLUDED_CATEGORIES, 4, (category) => getCoinMarkets({ category, perPage: 100, ttl: 6 * 3600 }));
  const excludedIds = new Set(excludedLists.flatMap((r) => (r.status === "fulfilled" ? r.value.map((c) => c.id) : [])));

  // 2. Candidate coins per category bucket, by market cap.
  const info = new Map<string, CoinMarket>();
  const candidates = new Map<string, { id: string }[]>();
  const catBuckets = BUCKETS.filter((b) => b.category);
  const lists = await mapLimit(catBuckets, 4, (b) => getCoinMarkets({ category: b.category, perPage: 40, ttl: 1800 }));
  catBuckets.forEach((b, i) => {
    const r = lists[i];
    if (r.status !== "fulfilled") return;
    const rows = r.value.filter((c) => (c.market_cap ?? 0) > 0);
    rows.forEach((c) => info.set(c.id, c));
    candidates.set(b.id, rows);
  });
  const fixedIds = BUCKETS.flatMap((b) => b.ids ?? []);
  for (const c of await getCoinMarkets({ ids: fixedIds, perPage: fixedIds.length, ttl: 1800 })) info.set(c.id, c);

  // 3. One bucket per coin, then market cap history for every chosen coin.
  const assigned = assignMembers(BUCKETS, candidates, excludedIds);
  const allIds = [...new Set([...assigned.values()].flat())];
  const charts = await mapLimit(allIds, 8, (id) => getCoinChart(id, 31));
  const caps = new Map<string, ReturnType<typeof clean>>();
  const vols = new Map<string, ReturnType<typeof clean>>();
  allIds.forEach((id, i) => {
    const r = charts[i];
    if (r.status === "fulfilled") {
      caps.set(id, clean(r.value.market_caps));
      vols.set(id, clean(r.value.total_volumes));
    }
  });

  const reference = caps.get("bitcoin");
  if (!reference || reference.length === 0) throw new Error("Bitcoin history unavailable; cannot align flows");

  const inputs: BucketInput[] = BUCKETS.map((def) => ({
    def,
    members: (assigned.get(def.id) ?? []).map((id) => {
      const c = info.get(id);
      return {
        id,
        symbol: (c?.symbol ?? id).toUpperCase(),
        name: c?.name ?? id,
        image: c?.image ?? null,
        volume24h: c?.total_volume ?? 0,
        marketCaps: caps.get(id) ?? [],
        volumes: vols.get(id) ?? [],
      };
    }),
  }));
  return computeFlows(inputs, reference);
}
