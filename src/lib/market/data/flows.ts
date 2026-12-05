import "server-only";
import { getCoinChart, getCoinMarkets, type CoinMarket } from "../../coingecko/market";
import { mapLimit } from "../../concurrency";
import { cachedJson, type CacheOptions } from "../cache";
import { assignMembers, computeFlows, EXCLUDED_CATEGORIES, NARRATIVE_SETS, type BucketDef, type BucketInput, type FlowsResult, type NarrativeSet } from "../flows";
import { clean } from "../series";

const FLOWS_TTL = 30 * 60;

const CACHE_KEY: Record<NarrativeSet, string> = { main: "flows:v7", top20: "flows:top20:v3" };

export function getFlows(set: NarrativeSet = "main", options?: CacheOptions): Promise<FlowsResult> {
  return cachedJson(CACHE_KEY[set], FLOWS_TTL, () => computeFlowsLive(NARRATIVE_SETS[set].buckets), options);
}

async function computeFlowsLive(defs: BucketDef[]): Promise<FlowsResult> {
  const excludedLists = await mapLimit(EXCLUDED_CATEGORIES, 4, (category) => getCoinMarkets({ category, perPage: 100, ttl: 6 * 3600 }));
  const excludedIds = new Set(excludedLists.flatMap((r) => (r.status === "fulfilled" ? r.value.map((c) => c.id) : [])));

  const info = new Map<string, CoinMarket>();
  const candidates = new Map<string, { id: string }[]>();
  const catBuckets = defs.filter((b) => b.category);
  const lists = await mapLimit(catBuckets, 4, (b) => getCoinMarkets({ category: b.category, perPage: 40, ttl: 1800 }));
  catBuckets.forEach((b, i) => {
    const r = lists[i];
    if (r.status !== "fulfilled") return;
    const rows = r.value.filter((c) => (c.market_cap ?? 0) > 0);
    rows.forEach((c) => info.set(c.id, c));
    candidates.set(b.id, rows);
  });
  const fixedIds = defs.flatMap((b) => b.ids ?? []);
  for (const c of await getCoinMarkets({ ids: fixedIds, perPage: fixedIds.length, ttl: 1800 })) info.set(c.id, c);

  const assigned = assignMembers(defs, candidates, excludedIds);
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

  const inputs: BucketInput[] = defs.map((def) => ({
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
