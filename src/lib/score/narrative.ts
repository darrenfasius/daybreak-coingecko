import { formatPct, formatSigma, formatUsd } from "../format";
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
    const verb = (x: number) => (x >= 0 ? "outperformed" : "underperformed");
    const reasons: Reason[] = [
      {
        code: cur >= 0 ? "sector_outperform" : "sector_underperform",
        text: `Solana ${s.label} tokens ${verb(cur)} SOL by ${formatPct(Math.abs(comp.dayRelPct), { signed: false })} today, a ${formatSigma(z)} day for this sector`,
        weight: energy > 0 ? (0.6 * zd * zd) / energy : 1,
      },
      {
        code: week >= 0 ? "sector_week_outperform" : "sector_week_underperform",
        text:
          zWeek === null
            ? `7-day performance vs SOL: ${formatPct(comp.weekRelPct)}`
            : `${formatPct(comp.weekRelPct)} vs SOL over 7 days, a ${formatSigma(zWeek)} week for this sector`,
        weight: energy > 0 ? (0.4 * zw * zw) / energy : 0,
      },
      {
        code: "sector_share",
        text: `${(share * 100).toFixed(1)}% of tracked Solana narrative market cap (${formatPts((share - shareWeekAgo) * 100)} this week)`,
        weight: 0,
      },
    ];

    reasons.sort((a, b) => b.weight - a.weight);
    const surprise = Math.sqrt(energy);
    out.set(s.id, { eligible: true, score: surpriseToScore(surprise), surprise, components: comp, reasons });
  }
  return out;
}

function formatPts(p: number): string {
  return `${p >= 0 ? "+" : "-"}${Math.abs(p).toFixed(1)} pts`;
}
