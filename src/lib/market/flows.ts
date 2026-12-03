import { changeOver, sumAligned, valueAt, PERIOD_MS, PERIODS, last, type Period, type Series } from "./series";

export interface BucketDef {
  id: string;
  label: string;
  ids?: string[];
  category?: string;
  size?: number;
  excludeFromVolumeShare?: boolean;
}

export const BUCKETS: BucketDef[] = [
  { id: "stablecoins", label: "Stablecoins", category: "stablecoins", size: 10, excludeFromVolumeShare: true },
  { id: "bitcoin", label: "Bitcoin", ids: ["bitcoin"] },
  { id: "ethereum", label: "Ethereum", ids: ["ethereum"] },
  { id: "layer-1", label: "Other Layer 1s", category: "layer-1", size: 10 },
  { id: "layer-2", label: "Layer 2s", category: "layer-2", size: 8 },
  { id: "rwa", label: "Real-world assets", category: "real-world-assets-rwa", size: 10 },
  { id: "ai", label: "AI", category: "artificial-intelligence", size: 10 },
  { id: "defi", label: "DeFi", category: "decentralized-finance-defi", size: 10 },
  { id: "meme", label: "Memes", category: "meme-token", size: 10 },
  { id: "exchange", label: "Exchange tokens", category: "exchange-based-tokens", size: 6 },
  { id: "gaming", label: "Gaming", category: "gaming", size: 8 },
  { id: "depin", label: "DePIN", category: "depin", size: 8 },
];

export const EXCLUDED_CATEGORIES = [
  "wrapped-tokens",
  "bridged-tokens",
  "bridged-stablecoins",
  "liquid-staking-tokens",
  "liquid-restaking-tokens",
];

export interface MemberInput {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  volume24h: number;
  marketCaps: Series;
  volumes?: Series;
}

export interface BucketInput {
  def: BucketDef;
  members: MemberInput[];
}

export interface Exclusion {
  id: string;
  symbol: string;
  reason: string;
}

export function detectGlitch(series: Series, maxHourlyJump = 2, minCap = 50e6): string | null {
  for (let i = 1; i < series.length; i++) {
    const [t0, a] = series[i - 1];
    const [t1, b] = series[i];
    if (Math.max(a, b) < minCap || a <= 0 || b <= 0) continue;
    const ratio = b / a;
    const hours = Math.max(1, (t1 - t0) / 3_600_000);
    if (Math.abs(Math.log(ratio)) > Math.log(maxHourlyJump) * Math.min(hours, 3)) {
      return `market cap jumped ${ratio > 1 ? "+" : ""}${((ratio - 1) * 100).toFixed(0)}% in ${Math.round(hours)}h (data glitch)`;
    }
  }
  return null;
}

export interface MemberResult {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  marketCap: number;
  volume24h: number;
  change: Partial<Record<Period, number>>;
}

export interface BucketResult {
  id: string;
  label: string;
  members: MemberResult[];
  excluded: Exclusion[];
  marketCap: number;
  volume24h: number;
  volumeShare: number | null;
  volumeAt: Partial<Record<"now" | Period, number>>;
  excludeFromVolumeShare: boolean;
  series: Series;
  change: Partial<Record<Period, { abs: number; pct: number }>>;
  share: { now: number } & Partial<Record<Period, number>>;
}

export interface FlowsResult {
  generatedAt: number;
  buckets: BucketResult[];
  total: { marketCap: number; volume24h: number; change: Partial<Record<Period, { abs: number; pct: number }>> };
}

const TOLERANCE = 90 * 60_000;

export function computeFlows(inputs: BucketInput[], reference: Series, now = Date.now()): FlowsResult {
  const prepared = inputs.map(({ def, members }) => {
    const excluded: Exclusion[] = [];
    const kept: MemberInput[] = [];
    for (const m of members) {
      const glitch = detectGlitch(m.marketCaps);
      if (glitch) excluded.push({ id: m.id, symbol: m.symbol, reason: glitch });
      else if (m.marketCaps.length === 0) excluded.push({ id: m.id, symbol: m.symbol, reason: "no market cap history" });
      else kept.push(m);
    }
    const series = kept.length ? sumAligned(reference, kept.map((m) => m.marketCaps), TOLERANCE) : [];
    const withVolumes = kept.filter((m) => m.volumes && m.volumes.length > 0);
    const volumeSeries = withVolumes.length === kept.length && kept.length ? sumAligned(reference, withVolumes.map((m) => m.volumes!), TOLERANCE) : [];
    return { def, kept, excluded, series, volumeSeries, volume24h: kept.reduce((a, m) => a + (m.volume24h || 0), 0) };
  });

  const nonEmpty = prepared.filter((p) => p.series.length > 0);
  const totalSeries = sumAligned(reference, nonEmpty.map((p) => p.series), TOLERANCE);
  const totalNow = last(totalSeries)?.[1] ?? 0;
  const totalVolume = nonEmpty.reduce((a, p) => a + p.volume24h, 0);
  const attentionVolume = nonEmpty.filter((p) => !p.def.excludeFromVolumeShare).reduce((a, p) => a + p.volume24h, 0);
  const endT = last(totalSeries)?.[0];

  const totalAt = (period: Period) => (endT === undefined ? undefined : valueAt(totalSeries, endT - PERIOD_MS[period], TOLERANCE));

  const buckets: BucketResult[] = prepared.map((p) => {
    const nowCap = endT !== undefined ? (valueAt(p.series, endT, TOLERANCE) ?? 0) : 0;
    const change: BucketResult["change"] = {};
    const share: BucketResult["share"] = { now: totalNow > 0 ? nowCap / totalNow : 0 };
    for (const period of PERIODS) {
      const c = changeOver(p.series, period);
      if (c) change[period] = { abs: c.abs, pct: c.pct };
      const thenTotal = totalAt(period);
      if (c && thenTotal) share[period] = c.from / thenTotal;
    }
    return {
      id: p.def.id,
      label: p.def.label,
      members: p.kept.map((m) => {
        const change: MemberResult["change"] = {};
        for (const period of PERIODS) {
          const c = changeOver(m.marketCaps, period);
          if (c) change[period] = c.pct;
        }
        return { id: m.id, symbol: m.symbol, name: m.name, image: m.image, marketCap: last(m.marketCaps)?.[1] ?? 0, volume24h: m.volume24h, change };
      }),
      excluded: p.excluded,
      marketCap: nowCap,
      volume24h: p.volume24h,
      volumeShare: p.def.excludeFromVolumeShare ? null : attentionVolume > 0 ? p.volume24h / attentionVolume : 0,
      volumeAt: volumeAt(p.volumeSeries, endT),
      excludeFromVolumeShare: !!p.def.excludeFromVolumeShare,
      series: downsample(p.series, 4 * 3_600_000),
      change,
      share,
    };
  });

  const totalChange: FlowsResult["total"]["change"] = {};
  for (const period of PERIODS) {
    const c = changeOver(totalSeries, period);
    if (c) totalChange[period] = { abs: c.abs, pct: c.pct };
  }

  return { generatedAt: now, buckets, total: { marketCap: totalNow, volume24h: totalVolume, change: totalChange } };
}

function volumeAt(series: Series, endT: number | undefined): BucketResult["volumeAt"] {
  const out: BucketResult["volumeAt"] = {};
  if (endT === undefined || series.length === 0) return out;
  const now = valueAt(series, endT, TOLERANCE);
  if (now !== undefined) out.now = now;
  for (const period of PERIODS) {
    const v = valueAt(series, endT - PERIOD_MS[period], TOLERANCE);
    if (v !== undefined) out[period] = v;
  }
  return out;
}

export interface AttentionShare {
  id: string;
  label: string;
  share: number;
  shareThen?: number;
  deltaPts?: number;
}

export function attentionShares(buckets: BucketResult[], include: (id: string) => boolean, period: Period): AttentionShare[] {
  const chosen = buckets.filter((b) => !b.excludeFromVolumeShare && include(b.id) && (b.volumeAt.now ?? 0) > 0);
  const totalNow = chosen.reduce((a, b) => a + (b.volumeAt.now ?? 0), 0);
  const complete = chosen.every((b) => b.volumeAt[period] !== undefined);
  const totalThen = complete ? chosen.reduce((a, b) => a + b.volumeAt[period]!, 0) : 0;
  return chosen
    .map((b) => {
      const share = totalNow > 0 ? b.volumeAt.now! / totalNow : 0;
      const shareThen = complete && totalThen > 0 ? b.volumeAt[period]! / totalThen : undefined;
      return { id: b.id, label: b.label, share, shareThen, deltaPts: shareThen === undefined ? undefined : (share - shareThen) * 100 };
    })
    .sort((a, b) => b.share - a.share);
}

export function downsample(series: Series, stepMs: number): Series {
  if (series.length === 0) return [];
  const out: Series = [series[0]];
  let bucket = Math.floor(series[0][0] / stepMs);
  let pending: Series[number] | undefined;
  for (let i = 1; i < series.length; i++) {
    const b = Math.floor(series[i][0] / stepMs);
    if (b !== bucket && pending) out.push(pending);
    bucket = b;
    pending = series[i];
  }
  if (pending) out.push(pending);
  return out;
}

export function assignMembers(
  defs: BucketDef[],
  candidates: Map<string, { id: string }[]>,
  excludedIds: Set<string>,
): Map<string, string[]> {
  const taken = new Set<string>();
  const out = new Map<string, string[]>();
  for (const def of defs) {
    const pool = def.ids ? def.ids.map((id) => ({ id })) : (candidates.get(def.id) ?? []);
    const chosen: string[] = [];
    for (const c of pool) {
      if (chosen.length >= (def.size ?? pool.length)) break;
      if (taken.has(c.id) || excludedIds.has(c.id)) continue;
      chosen.push(c.id);
      taken.add(c.id);
    }
    out.set(def.id, chosen);
  }
  return out;
}
