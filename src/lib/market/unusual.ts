import { formatPct, formatUsd } from "../format";
import { attentionShares, type BucketResult } from "./flows";
import type { FearGreed } from "./sentiment";
import { valueAt, type Series } from "./series";

export type UnusualKind = "narrative" | "stablecoins" | "attention" | "sentiment";

export interface UnusualItem {
  id: string;
  kind: UnusualKind;
  tone: "up" | "down";
  headline: string;
  detail: string;
  score: number;
}

export interface UnusualToday {
  items: UnusualItem[];
  checked: number;
}

export interface DailyChange {
  pct: number;
  abs: number;
}

const DAY = 86_400_000;
const STEP_TOLERANCE = 3 * 3_600_000;
const MIN_HISTORY = 10;
const MAX_ITEMS = 4;

export const THRESHOLDS = {
  ratio: 3,
  recordRatio: 2,
  narrativeMovePct: 3,
  bitcoinMovePct: 0.5,
  stablecoinUsd: 250e6,
  sentimentPoints: 10,
  attentionMultiple: 2,
  attentionPts: 2,
  attentionMinShare: 0.01,
} as const;

const SKIP_AS_NARRATIVE = new Set(["stablecoins", "bitcoin"]);
const ATTENTION_EXCLUDES = new Set(["bitcoin", "ethereum", "layer-1"]);

export function dailyChanges(series: Series, days = 30): DailyChange[] {
  const end = series[series.length - 1]?.[0];
  if (end === undefined) return [];
  const out: DailyChange[] = [];
  for (let k = 0; k < days; k++) {
    const now = valueAt(series, end - k * DAY, STEP_TOLERANCE);
    const then = valueAt(series, end - (k + 1) * DAY, STEP_TOLERANCE);
    if (now === undefined || then === undefined) break;
    out.push({ abs: now - then, pct: then !== 0 ? (now / then - 1) * 100 : 0 });
  }
  return out;
}

export function median(xs: number[]): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}

export interface Surprise {
  usual: number;
  ratio: number;
  record: boolean;
}

export function surprise(today: number, history: number[]): Surprise | null {
  if (history.length < MIN_HISTORY) return null;
  const sizes = history.map(Math.abs);
  const usual = median(sizes);
  if (usual <= 0) return null;
  return { usual, ratio: Math.abs(today) / usual, record: Math.abs(today) > Math.max(...sizes) };
}

const isUnusual = (s: Surprise) => s.ratio >= THRESHOLDS.ratio || (s.record && s.ratio >= THRESHOLDS.recordRatio);

function usualText(s: Surprise, usual: string): string {
  return s.record ? `Its biggest one-day move in a month. A usual day moves it about ${usual}.` : `About ${times(s.ratio)} its usual daily move of ${usual}.`;
}

function times(ratio: number): string {
  return ratio >= 10 ? "more than 10 times" : `${Math.round(ratio)} times`;
}

const unsigned = (pct: number) => formatPct(Math.abs(pct), { signed: false });

export function narrativeMoves(buckets: BucketResult[], bitcoin24hPct?: number | null): UnusualItem[] {
  const btc = bitcoin24hPct ?? buckets.find((b) => b.id === "bitcoin")?.change["1D"]?.pct;
  const out: UnusualItem[] = [];
  for (const b of buckets) {
    if (SKIP_AS_NARRATIVE.has(b.id)) continue;
    const today = b.change["1D"]?.pct;
    if (today === undefined || Math.abs(today) < THRESHOLDS.narrativeMovePct) continue;
    const s = surprise(
      today,
      dailyChanges(b.series)
        .slice(1)
        .map((c) => c.pct),
    );
    if (!s || !isUnusual(s)) continue;
    const up = today > 0;
    const against = btc !== undefined && Math.abs(btc) >= THRESHOLDS.bitcoinMovePct && btc > 0 !== up;
    out.push({
      id: `narrative-${b.id}`,
      kind: "narrative",
      tone: up ? "up" : "down",
      headline: against
        ? `${b.label} is ${up ? "up" : "down"} ${unsigned(today)} while Bitcoin is ${btc! > 0 ? "up" : "down"} ${unsigned(btc!)}`
        : `${b.label} ${up ? "jumped" : "dropped"} ${unsigned(today)} today`,
      detail: usualText(s, unsigned(s.usual)),
      score: s.ratio * (against ? 1.5 : 1),
    });
  }
  return out;
}

export function stablecoinFlow(bucket: BucketResult | undefined): UnusualItem | null {
  const today = bucket?.change["1D"]?.abs;
  if (!bucket || today === undefined || Math.abs(today) < THRESHOLDS.stablecoinUsd) return null;
  const s = surprise(
    today,
    dailyChanges(bucket.series)
      .slice(1)
      .map((c) => c.abs),
  );
  if (!s || !isUnusual(s)) return null;
  const grew = today > 0;
  const usual = formatUsd(s.usual);
  return {
    id: "stablecoins",
    kind: "stablecoins",
    tone: grew ? "up" : "down",
    headline: `Stablecoin supply ${grew ? "grew" : "shrank"} ${formatUsd(Math.abs(today))} today`,
    detail: `${grew ? "Cash is coming into crypto" : "Cash is leaving crypto"} faster than usual. ${
      s.record ? `The biggest one-day ${grew ? "inflow" : "outflow"} in a month; a usual day moves supply by about ${usual}.` : `About ${times(s.ratio)} the usual daily change of ${usual}.`
    }`,
    score: s.ratio,
  };
}

export function attentionJumps(buckets: BucketResult[]): UnusualItem[] {
  return attentionShares(buckets, (id) => !ATTENTION_EXCLUDES.has(id), "1D")
    .filter(
      (a) =>
        a.shareThen !== undefined &&
        a.shareThen >= THRESHOLDS.attentionMinShare &&
        a.share / a.shareThen >= THRESHOLDS.attentionMultiple &&
        (a.deltaPts ?? 0) >= THRESHOLDS.attentionPts,
    )
    .map((a) => {
      const multiple = a.share / a.shareThen!;
      return {
        id: `attention-${a.id}`,
        kind: "attention" as const,
        tone: "up" as const,
        headline: `Traders piled into ${a.label}`,
        detail: `Its share of trading volume went from ${(a.shareThen! * 100).toFixed(1)}% to ${(a.share * 100).toFixed(1)}% since yesterday, about ${
          multiple >= 10 ? "more than 10 times" : `${multiple.toFixed(1)} times`
        } as much. Shares are among narratives outside Bitcoin, Ethereum and other Layer 1s.`,
        score: multiple,
      };
    });
}

export function sentimentSwing(fg: FearGreed | null): UnusualItem | null {
  const d = fg?.compare["1D"];
  if (!fg || !d || Math.abs(d.delta) < THRESHOLDS.sentimentPoints) return null;
  const s = surprise(
    d.delta,
    dailyChanges(fg.history)
      .slice(1)
      .map((c) => c.abs),
  );
  if (!s || !isUnusual(s)) return null;
  const points = Math.round(Math.abs(d.delta));
  const usual = `${Math.round(s.usual)} ${Math.round(s.usual) === 1 ? "point" : "points"}`;
  return {
    id: "sentiment",
    kind: "sentiment",
    tone: d.delta > 0 ? "up" : "down",
    headline: d.label !== fg.label ? `Sentiment swung from ${d.label.toLowerCase()} to ${fg.label.toLowerCase()} in a day` : `Fear & Greed ${d.delta > 0 ? "rose" : "fell"} ${points} points in a day`,
    detail: `It moved ${points} points since yesterday. ${s.record ? `The biggest one-day swing in a month; a usual day moves it about ${usual}.` : `A usual day moves it about ${usual}.`}`,
    score: s.ratio,
  };
}

export function buildUnusual(input: { narratives: BucketResult[] | null; sentiment: FearGreed | null; bitcoin24hPct?: number | null }): UnusualToday {
  const buckets = input.narratives ?? [];
  const candidates: (UnusualItem | null)[] = [
    ...narrativeMoves(buckets, input.bitcoin24hPct),
    stablecoinFlow(buckets.find((b) => b.id === "stablecoins")),
    ...attentionJumps(buckets),
    sentimentSwing(input.sentiment),
  ];
  const items = candidates
    .filter((x): x is UnusualItem => x !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, MAX_ITEMS);
  const checked = buckets.filter((b) => !SKIP_AS_NARRATIVE.has(b.id)).length + (buckets.some((b) => b.id === "stablecoins") ? 1 : 0) + (input.sentiment ? 1 : 0);
  return { items, checked };
}
