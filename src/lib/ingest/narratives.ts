import { cgGet } from "../coingecko/client";
import { coinMarketChart, solanaCoinsInCategory, type CoinMarket } from "../coingecko/endpoints";
import { upsertEvent } from "../events";
import { scoreNarratives, type SectorSeries } from "../score/narrative";
import { mapLimit } from "./util";

/** Solana sector narratives tracked by Daybreak, keyed by CoinGecko category ID. */
export const SECTORS = [
  { id: "artificial-intelligence", label: "AI" },
  { id: "depin", label: "DePIN" },
  { id: "payment-solutions", label: "Payments" },
  { id: "real-world-assets-rwa", label: "RWA" },
  { id: "decentralized-finance-defi", label: "DeFi" },
  { id: "meme-token", label: "Meme" },
  { id: "gaming", label: "Gaming" },
] as const;

const MEMBERS_PER_SECTOR = 10;
const PAGES_PER_SECTOR = 3;
const DAYS = 30;

/**
 * Tokens whose primary chain on CoinGecko is not Solana but that migrated their
 * main token to Solana. Kept short and explicit.
 */
const MIGRATED_TO_SOLANA = new Set(["render-token"]);

export interface NarrativeEventData extends Record<string, unknown> {
  sectorId: string;
  label: string;
  members: { id: string; symbol: string; name: string; image: string | null; marketCap: number; change24h: number | null }[];
  marketCapUsd: number;
  dayRelPct: number;
  dayAbsPct: number;
  weekRelPct: number;
  relIndex: number[];
  dates: string[];
  /** Every tracked sector's share now and a week ago, for the rotation chart. */
  rotation: { id: string; label: string; share: number; shareWeekAgo: number; dayRelPct: number }[];
}

async function isSolanaNative(id: string): Promise<boolean> {
  if (MIGRATED_TO_SOLANA.has(id)) return true;
  const coin = await cgGet<{ asset_platform_id: string | null }>(
    `/coins/${id}`,
    { localization: false, tickers: false, market_data: false, community_data: false, developer_data: false },
    7 * 86400,
  );
  return coin.asset_platform_id === "solana";
}

/** Daily points at 00:00 UTC plus the latest "now" point, keyed by day. */
function dailyKeyed(points: [number, number][]): Map<string, number> {
  const m = new Map<string, number>();
  points.forEach(([ts, v], i) => {
    const isLast = i === points.length - 1;
    if (ts % 86_400_000 === 0) m.set(new Date(ts).toISOString().slice(0, 10), v);
    else if (isLast) m.set("now", v);
  });
  return m;
}

const isPegged = (prices: [number, number][]) => prices.length > 0 && prices.every(([, p]) => p > 0.95 && p < 1.05);

export async function ingestNarratives(now = new Date()) {
  const sol = await coinMarketChart("solana", DAYS);
  const solMap = dailyKeyed(sol.prices);
  const keys = [...solMap.keys()]; // ascending days, then "now"

  const sectorMembers = new Map<string, CoinMarket[]>();
  for (const s of SECTORS) {
    const coins: CoinMarket[] = [];
    for (let page = 1; page <= PAGES_PER_SECTOR && coins.length < MEMBERS_PER_SECTOR; page++) {
      const batch = await solanaCoinsInCategory(s.id, page);
      const native = await mapLimit(batch, 6, (c) => isSolanaNative(c.id));
      batch.forEach((c, i) => {
        const r = native[i];
        if (r.status === "fulfilled" && r.value && (c.market_cap ?? 0) > 0) coins.push(c);
      });
      if (batch.length < 20) break;
    }
    sectorMembers.set(s.id, coins);
  }

  const uniqueIds = [...new Set([...sectorMembers.values()].flat().map((c) => c.id))];
  const charts = new Map<string, Awaited<ReturnType<typeof coinMarketChart>>>();
  const settled = await mapLimit(uniqueIds, 8, (id) => coinMarketChart(id, DAYS));
  uniqueIds.forEach((id, i) => {
    const r = settled[i];
    if (r.status === "fulfilled" && !isPegged(r.value.prices)) charts.set(id, r.value);
  });

  const series: SectorSeries[] = [];
  const membersOut = new Map<string, NarrativeEventData["members"]>();
  for (const s of SECTORS) {
    const members: CoinMarket[] = [];
    const caps = new Array(keys.length).fill(0);
    for (const c of sectorMembers.get(s.id) ?? []) {
      if (members.length >= MEMBERS_PER_SECTOR) break;
      const ch = charts.get(c.id);
      if (!ch) continue;
      const m = dailyKeyed(ch.market_caps);
      if (!keys.every((k) => (m.get(k) ?? 0) > 0)) continue; // needs full history
      keys.forEach((k, i) => (caps[i] += m.get(k)!));
      members.push(c);
    }
    series.push({ id: s.id, label: s.label, members: members.length, marketCaps: caps });
    membersOut.set(
      s.id,
      members.map((c) => ({
        id: c.id,
        symbol: c.symbol.toUpperCase(),
        name: c.name,
        image: c.image ?? null,
        marketCap: c.market_cap ?? 0,
        change24h: c.price_change_percentage_24h,
      })),
    );
  }

  const results = scoreNarratives(
    series,
    keys.map((k) => solMap.get(k)!),
  );
  const rotation = SECTORS.flatMap((s) => {
    const r = results.get(s.id);
    return r?.components
      ? [{ id: s.id, label: s.label, share: r.components.share, shareWeekAgo: r.components.shareWeekAgo, dayRelPct: r.components.dayRelPct }]
      : [];
  });

  const today = now.toISOString().slice(0, 10);
  const dayStart = Math.floor(Date.parse(today) / 1000);
  const dates = keys.map((k) => (k === "now" ? now.toISOString() : k));
  let stored = 0;
  for (const s of SECTORS) {
    const r = results.get(s.id)!;
    if (!r.eligible || !r.components) continue;
    const c = r.components;
    const data: NarrativeEventData = {
      sectorId: s.id,
      label: s.label,
      members: membersOut.get(s.id) ?? [],
      marketCapUsd: c.marketCapUsd,
      dayRelPct: c.dayRelPct,
      dayAbsPct: c.dayAbsPct,
      weekRelPct: c.weekRelPct,
      relIndex: c.relIndex,
      dates,
      rotation,
    };
    await upsertEvent({
      id: `narrative:${s.id}:${today}`,
      kind: "narrative",
      subjectId: s.id,
      title: `Solana ${s.label}`,
      symbol: s.label,
      imageUrl: null,
      score: r.score,
      surprise: r.surprise,
      direction: c.dayRelPct > 0 ? "up" : c.dayRelPct < 0 ? "down" : "flat",
      reasons: r.reasons,
      components: { ...c, relIndex: undefined },
      data,
      detectedAt: now.getTime(),
      windowStart: dayStart,
    });
    stored++;
  }
  return {
    sectors: Object.fromEntries(
      SECTORS.map((s) => {
        const r = results.get(s.id)!;
        return [s.label, r.eligible ? { score: r.score, members: series.find((x) => x.id === s.id)!.members } : { gate: r.gate }];
      }),
    ),
    stored,
  };
}
