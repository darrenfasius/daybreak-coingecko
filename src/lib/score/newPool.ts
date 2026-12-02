import { formatHours, formatMultiple, formatUsd } from "../format";
import { percentileRank, probit } from "./stats";
import type { Reason, ScoreResult } from "./types";

/**
 * New Pool Surprise Score.
 *
 * A brand-new pool has no history of its own, so its baseline is the cohort:
 * every other Solana pool launched in the same window. New-pool metrics are
 * extremely heavy-tailed (a few pools do 50x turnover), so instead of z-scores
 * on raw values we use ranks, which can't blow up:
 *
 *   for each feature f in {turnover, traders, buy share}:
 *     p_f = percentile rank within the cohort (ties count half), clamped to [0.5/N, 1 - 0.5/N]
 *     z_f = probit(p_f)                       ("how many sigmas above the typical new pool")
 *   composite = 0.4 z_turnover + 0.4 z_traders + 0.2 z_buyShare
 *   score     = 100 * percentile rank of composite within the cohort
 *
 * So "score 97" means: stronger than 97% of the new Solana pools launched in the window.
 *   turnover  = 6h volume / liquidity
 *   traders   = unique traders in 6h
 *   buy share = buys / (buys + sells) in 6h
 */

export interface NewPoolConfig {
  minLiquidityUsd: number;
  minAgeHours: number;
  maxAgeHours: number;
  minCohort: number;
  weights: { turnover: number; traders: number; buyShare: number };
}

export const DEFAULT_NEW_POOL_CONFIG: NewPoolConfig = {
  minLiquidityUsd: 20_000,
  minAgeHours: 1,
  maxAgeHours: 48,
  minCohort: 15,
  weights: { turnover: 0.4, traders: 0.4, buyShare: 0.2 },
};

export interface NewPoolInput {
  id: string;
  reserveUsd: number;
  volumeH6: number;
  uniqueTradersH6: number;
  buysH6: number;
  sellsH6: number;
  createdAt: Date;
}

interface Feature {
  value: number;
  pctRank: number;
  z: number;
}

export interface NewPoolComponents {
  cohortSize: number;
  ageHours: number;
  turnover: Feature;
  traders: Feature;
  buyShare: Feature;
  composite: number;
  reserveUsd: number;
  volumeH6: number;
}

export function scoreNewPools(
  pools: NewPoolInput[],
  now: Date,
  config: NewPoolConfig = DEFAULT_NEW_POOL_CONFIG,
): Map<string, ScoreResult<NewPoolComponents | null>> {
  const out = new Map<string, ScoreResult<NewPoolComponents | null>>();
  const ageOf = (p: NewPoolInput) => (now.getTime() - p.createdAt.getTime()) / 3.6e6;

  const cohort: NewPoolInput[] = [];
  for (const p of pools) {
    const age = ageOf(p);
    let gate: string | undefined;
    if (!(p.reserveUsd >= config.minLiquidityUsd))
      gate = `liquidity ${formatUsd(p.reserveUsd)} below floor ${formatUsd(config.minLiquidityUsd)}`;
    else if (age < config.minAgeHours) gate = `pool only ${formatHours(age)} old (min ${formatHours(config.minAgeHours)})`;
    else if (age > config.maxAgeHours) gate = `pool ${formatHours(age)} old, no longer new`;
    if (gate) out.set(p.id, { eligible: false, gate, score: 0, surprise: 0, components: null, reasons: [] });
    else cohort.push(p);
  }

  const n = cohort.length;
  if (n < config.minCohort) {
    for (const p of cohort)
      out.set(p.id, {
        eligible: false,
        gate: `cohort of ${n} eligible new pools is too small (need ${config.minCohort})`,
        score: 0,
        surprise: 0,
        components: null,
        reasons: [],
      });
    return out;
  }

  const feature = (values: number[]): Feature[] =>
    values.map((v) => {
      const p = Math.min(1 - 0.5 / n, Math.max(0.5 / n, percentileRank(v, values) + 0.5 / n));
      return { value: v, pctRank: p, z: probit(p) };
    });
  const turnover = feature(cohort.map((p) => p.volumeH6 / p.reserveUsd));
  const traders = feature(cohort.map((p) => p.uniqueTradersH6));
  const buyShare = feature(
    cohort.map((p) => {
      const t = p.buysH6 + p.sellsH6;
      return t > 0 ? p.buysH6 / t : 0.5;
    }),
  );
  const w = config.weights;
  const composite = cohort.map((_, i) => w.turnover * turnover[i].z + w.traders * traders[i].z + w.buyShare * buyShare[i].z);

  cohort.forEach((p, i) => {
    const comp: NewPoolComponents = {
      cohortSize: n,
      ageHours: ageOf(p),
      turnover: turnover[i],
      traders: traders[i],
      buyShare: buyShare[i],
      composite: composite[i],
      reserveUsd: p.reserveUsd,
      volumeH6: p.volumeH6,
    };
    const score = Math.round(100 * percentileRank(composite[i], composite) + 50 / n);
    // User-facing comparisons count exactly how many *other* pools this one beats.
    const others = n - 1;
    const beaten = (arr: Feature[]) => arr.filter((f, j) => j !== i && f.value < arr[i].value).length;
    /** "than any of the other 40 new pools" / "than 87% of the other 40 new pools" */
    const than = (arr: Feature[], noun: string) => {
      const k = beaten(arr);
      return k === others ? `than any of the other ${others} ${noun}` : `than ${Math.floor((100 * k) / others)}% of the other ${others} ${noun}`;
    };
    const window = comp.ageHours < 6 ? `its first ${formatHours(comp.ageHours)}` : "the last 6 hours";
    const reasons: Reason[] = [];
    const contrib = (wt: number, f: Feature) => Math.max(0, wt * f.z);
    if (traders[i].pctRank >= 0.75)
      reasons.push({
        code: "trader_rush",
        text: `${traders[i].value.toLocaleString("en-US")} different wallets traded it in ${window}`,
        detail: `More traders ${than(traders, "Solana pools launched in the last 2 days")}`,
        weight: contrib(w.traders, traders[i]),
      });
    if (turnover[i].pctRank >= 0.75)
      reasons.push({
        code: "high_turnover",
        text: `${formatUsd(p.volumeH6)} traded through a ${formatUsd(p.reserveUsd)} pool`,
        detail: `That is ${formatMultiple(turnover[i].value)} the pool's size, busier ${than(turnover, "new pools")}`,
        weight: contrib(w.turnover, turnover[i]),
      });
    if (buyShare[i].pctRank >= 0.75)
      reasons.push({
        code: "buy_pressure",
        text: `${Math.round(buyShare[i].value * 100)}% of trades are buys`,
        detail: `More one-sided buying ${than(buyShare, "new pools")}`,
        weight: contrib(w.buyShare, buyShare[i]),
      });
    reasons.sort((a, b) => b.weight - a.weight);
    reasons.push({
      code: "launch_context",
      text: `Launched ${formatHours(comp.ageHours)} ago`,
      detail: `${formatUsd(p.reserveUsd)} available to trade right now`,
      weight: 0,
    });
    out.set(p.id, { eligible: true, score: Math.min(100, score), surprise: composite[i], components: comp, reasons });
  });

  return out;
}
