import { formatPct, formatUsd } from "../format";
import { rarity } from "./plain";
import { robustZ, surpriseToScore } from "./stats";
import type { Reason, ScoreResult } from "./types";

/**
 * Narrative Shift Score.
 *
 * A sector index is the summed market cap of its top Solana tokens per day.
 * Its daily return is measured relative to SOL, so a sector that merely
 * follows SOL up or down is not news:
 *   rel_d = ln(index_d / index_{d-1}) - ln(sol_d / sol_{d-1})
 * Two horizons, each a robust z-score against the sector's own history:
 *   zDay  = robustZ(rel_today, rel over the previous days)
 *   zWeek = robustZ(sum of the last 7 rel_d, 7-day sums that end ≥ 7 days earlier)
 *   S = sqrt(0.6 zDay^2 + 0.4 zWeek^2), score = 100 * (1 - exp(-S / 3))
 * A context reason adds the sector's share of all tracked Solana narratives.
 */

export interface NarrativeConfig {
  minMarketCapUsd: number;
  minMembers: number;
  minBaselineDays: number;
}

export const DEFAULT_NARRATIVE_CONFIG: NarrativeConfig = {
  minMarketCapUsd: 20_000_000,
  minMembers: 3,
  minBaselineDays: 14,
};

export interface SectorSeries {
  id: string;
  label: string;
  members: number;
  /** Daily summed market cap, ascending, aligned with `solPrices`. */
  marketCaps: number[];
}

export interface NarrativeComponents {
  label: string;
  members: number;
  marketCapUsd: number;
  dayRelPct: number;
  dayAbsPct: number;
  weekRelPct: number;
  z: number;
  zWeek: number | null;
  baselineDays: number;
  share: number;
  shareWeekAgo: number;
  /** Relative performance index vs SOL (starts at 100), for the chart. */
  relIndex: number[];
}

export function scoreNarratives(
  sectors: SectorSeries[],
  solPrices: number[],
  config: NarrativeConfig = DEFAULT_NARRATIVE_CONFIG,
): Map<string, ScoreResult<NarrativeComponents | null>> {
  const out = new Map<string, ScoreResult<NarrativeComponents | null>>();
  const n = solPrices.length;
  const last = (xs: number[], k = 0) => xs[xs.length - 1 - k];

  const totalNow = sectors.reduce((a, s) => a + (last(s.marketCaps) || 0), 0);
  const totalWeekAgo = sectors.reduce((a, s) => a + (last(s.marketCaps, 7) || 0), 0);

  for (const s of sectors) {
    const reject = (gate: string) =>
      out.set(s.id, { eligible: false, gate, score: 0, surprise: 0, components: null, reasons: [] });
    const mc = last(s.marketCaps);
    if (s.marketCaps.length !== n) {
      reject(`series length ${s.marketCaps.length} does not match SOL series ${n}`);
      continue;
    }
    if (!(mc >= config.minMarketCapUsd)) {
      reject(`sector market cap ${formatUsd(mc)} below ${formatUsd(config.minMarketCapUsd)}`);
      continue;
    }
    if (s.members < config.minMembers) {
      reject(`only ${s.members} tokens tracked (need ${config.minMembers})`);
      continue;
    }

    const rel: number[] = [];
    const abs: number[] = [];
    for (let d = 1; d < n; d++) {
      const a = Math.log(s.marketCaps[d] / s.marketCaps[d - 1]);
      const b = Math.log(solPrices[d] / solPrices[d - 1]);
      abs.push(a);
      rel.push(a - b);
    }
    if (rel.length - 1 < config.minBaselineDays) {
      reject(`only ${rel.length - 1} days of history (need ${config.minBaselineDays})`);
      continue;
    }
    const cur = rel[rel.length - 1];
    const z = robustZ(cur, rel.slice(0, -1), 0.005); // noise floor: 0.5%/day vs SOL
    const sum7 = (end: number) => rel.slice(end - 7, end).reduce((a, b) => a + b, 0);
    const week = sum7(rel.length);
    const pastWeeks: number[] = [];
    for (let end = 7; end <= rel.length - 7; end++) pastWeeks.push(sum7(end));
    const zWeek = pastWeeks.length >= 5 ? robustZ(week, pastWeeks, 0.015) : null; // noise floor: 1.5%/week vs SOL
    const relIndex = [100];
    for (const r of rel) relIndex.push(relIndex[relIndex.length - 1] * Math.exp(r));

    const share = totalNow > 0 ? mc / totalNow : 0;
    const shareWeekAgo = totalWeekAgo > 0 ? (last(s.marketCaps, 7) || 0) / totalWeekAgo : 0;
    const comp: NarrativeComponents = {
      label: s.label,
      members: s.members,
      marketCapUsd: mc,
      dayRelPct: (Math.exp(cur) - 1) * 100,
      dayAbsPct: (Math.exp(abs[abs.length - 1]) - 1) * 100,
      weekRelPct: (Math.exp(week) - 1) * 100,
      z,
      zWeek,
      baselineDays: rel.length - 1,
      share,
      shareWeekAgo,
      relIndex,
    };

    const zd = Math.min(Math.abs(z), 12);
    const zw = zWeek === null ? 0 : Math.min(Math.abs(zWeek), 12);
    const energy = 0.6 * zd * zd + 0.4 * zw * zw;
    // Plain language: "beat/trailed SOL by X%", and how often that happened in its own history.
    const vs = (x: number, pct: number, when: string) =>
      Math.abs(pct) < 0.05 ? `Moved in line with SOL ${when}` : `${x >= 0 ? "Beat" : "Trailed"} SOL by ${formatPct(Math.abs(pct), { signed: false })} ${when}`;
    const past = rel.slice(0, -1);
    const dayBigger = past.filter((r) => (cur >= 0 ? r >= cur : r <= cur)).length;
    const weekBigger = pastWeeks.filter((r) => (week >= 0 ? r >= week : r <= week)).length;
    const lead = (x: number) => (x >= 0 ? "lead over SOL" : "lag behind SOL");
    const delta = (share - shareWeekAgo) * 100;
    const reasons: Reason[] = [
      {
        code: cur >= 0 ? "sector_outperform" : "sector_underperform",
        text: vs(cur, comp.dayRelPct, "today"),
        detail: rarity(dayBigger, past.length, `daily ${lead(cur)}`, `${past.length} days`),
        weight: energy > 0 ? (0.6 * zd * zd) / energy : 1,
      },
      {
        code: week >= 0 ? "sector_week_outperform" : "sector_week_underperform",
        text: vs(week, comp.weekRelPct, "this week"),
        detail: pastWeeks.length > 0 ? rarity(weekBigger, pastWeeks.length, `weekly ${lead(week)}`, "month") : undefined,
        weight: energy > 0 ? (0.4 * zw * zw) / energy : 0,
      },
      {
        code: "sector_share",
        text: `${(share * 100).toFixed(1)}% of the Solana sectors Daybreak tracks`,
        detail: `${Math.abs(delta) < 0.05 ? "About the same as" : delta > 0 ? `Up ${delta.toFixed(1)} points from` : `Down ${Math.abs(delta).toFixed(1)} points from`} a week ago (${(shareWeekAgo * 100).toFixed(1)}%)`,
        weight: 0,
      },
    ];

    reasons.sort((a, b) => b.weight - a.weight);
    const surprise = Math.sqrt(energy);
    out.set(s.id, { eligible: true, score: surpriseToScore(surprise), surprise, components: comp, reasons });
  }
  return out;
}

