import { formatHours, formatMultiple, formatPct, formatUsd } from "../format";
import { rarity, spanLabel } from "./plain";
import { clamp, mean, median, robustZ, surpriseToScore } from "./stats";
import type { Candle, Reason, ScoreResult } from "./types";

/**
 * Mover Surprise Score.
 *
 * Splits an asset's hourly candles into consecutive blocks of `blockHours`.
 * The latest completed block is the "current" window; the blocks before it,
 * over `baselineDays`, are that asset's own baseline. Each signal is scored as
 * a robust z-score against the baseline, so a $50k hour can be a huge event for
 * one pool and noise for another.
 *
 *   zVol   = max(0, robustZ(log(1 + vol_now), log(1 + vol_baseline)))
 *   zPrice = |robustZ(ret_now, ret_baseline)|   (ret = log close-to-close return)
 *   zLiq   = |robustZ(dLiq_now, dLiq_baseline)| (only when snapshot history exists)
 *   S      = sqrt( Σ w_i * min(z_i, 12)^2 / Σ w_i )   (weights 0.5 / 0.35 / 0.15)
 *   score  = 100 * (1 - exp(-S / 3))
 *
 * Volume is compared on a log scale because DEX volume is heavy-tailed.
 * Noise floors on the spread (NOISE below) stop a calm baseline from turning an
 * ordinary move into a many-sigma event.
 */

/** Minimum spread per signal, in the units each z-score is computed in. */
export const NOISE = {
  /** log-volume: ±50% block-to-block is normal for DEX volume. */
  logVolume: Math.log(1.5),
  /** log-return per block: 1%. */
  logReturn: 0.01,
  /** log liquidity change per block: 2%. */
  logLiquidity: 0.02,
};

export interface MoverConfig {
  blockHours: number;
  baselineDays: number;
  minLiquidityUsd: number;
  minPoolAgeHours: number;
  minBaselineBlocks: number;
  minBlockVolumeUsd: number;
  weights: { volume: number; price: number; liquidity: number };
}

export const DEFAULT_MOVER_CONFIG: MoverConfig = {
  blockHours: 4,
  baselineDays: 7,
  minLiquidityUsd: 50_000,
  minPoolAgeHours: 72,
  minBaselineBlocks: 12,
  minBlockVolumeUsd: 10_000,
  weights: { volume: 0.5, price: 0.35, liquidity: 0.15 },
};

export interface LiquidityPoint {
  t: number; // unix seconds
  reserveUsd: number;
}

export interface MoverInput {
  /** Hourly candles, any order. Empty hours should be present with v = 0. */
  candles: Candle[];
  reserveUsd: number;
  poolCreatedAt: Date;
  now: Date;
  /** Optional liquidity snapshots, used for the liquidity-change component. */
  liquidityHistory?: LiquidityPoint[];
}

export interface MoverComponents {
  blockHours: number;
  baselineBlocks: number;
  volume: {
    z: number;
    current: number;
    baselineMedian: number;
    baselineMean: number;
    ratioToMean: number;
  } | null;
  price: {
    z: number;
    changePct: number;
    closeNow: number;
    closeBefore: number;
  } | null;
  liquidity: {
    z: number;
    changePct: number;
    reserveUsd: number;
  } | null;
  reserveUsd: number;
  poolAgeHours: number;
  direction: "up" | "down" | "flat";
}

const Z_CAP = 12;
const HOUR = 3600;

export function scoreMover(
  input: MoverInput,
  config: MoverConfig = DEFAULT_MOVER_CONFIG,
): ScoreResult<MoverComponents> {
  const { blockHours, baselineDays, weights } = config;
  const nowSec = Math.floor(input.now.getTime() / 1000);
  const poolAgeHours = (input.now.getTime() - input.poolCreatedAt.getTime()) / 3.6e6;

  const empty: MoverComponents = {
    blockHours,
    baselineBlocks: 0,
    volume: null,
    price: null,
    liquidity: null,
    reserveUsd: input.reserveUsd,
    poolAgeHours,
    direction: "flat",
  };
  const reject = (gate: string): ScoreResult<MoverComponents> => ({
    eligible: false,
    gate,
    score: 0,
    surprise: 0,
    components: empty,
    reasons: [],
  });

  if (!(input.reserveUsd >= config.minLiquidityUsd)) {
    return reject(`liquidity ${formatUsd(input.reserveUsd)} below floor ${formatUsd(config.minLiquidityUsd)}`);
  }
  if (!(poolAgeHours >= config.minPoolAgeHours)) {
    return reject(`pool age ${formatHours(poolAgeHours)} below minimum ${formatHours(config.minPoolAgeHours)}`);
  }

  // Completed candles only, ascending, de-duplicated by time.
  const byT = new Map<number, Candle>();
  for (const c of input.candles) if (c.t + HOUR <= nowSec) byT.set(c.t, c);
  const candles = [...byT.values()].sort((a, b) => a.t - b.t);

  const baselineBlocksWanted = Math.floor((baselineDays * 24) / blockHours);
  // +1 candle so the oldest block has a previous close to compute its return from.
  const needed = blockHours * (baselineBlocksWanted + 1) + 1;
  const window = candles.slice(-needed);
  const usableBlocks = Math.floor((window.length - 1) / blockHours);
  if (usableBlocks - 1 < config.minBaselineBlocks) {
    return reject(`only ${Math.max(0, usableBlocks - 1)} baseline blocks of history (need ${config.minBaselineBlocks})`);
  }

  // Build blocks from the newest backwards so the current block ends at the latest completed hour.
  const blocks: { vol: number; ret: number; closeNow: number; closeBefore: number }[] = [];
  for (let b = 0; b < usableBlocks; b++) {
    const end = window.length - b * blockHours; // exclusive
    const start = end - blockHours;
    const slice = window.slice(start, end);
    const prevClose = window[start - 1].c;
    const close = slice[slice.length - 1].c;
    const vol = slice.reduce((a, c) => a + c.v, 0);
    const ret = prevClose > 0 && close > 0 ? Math.log(close / prevClose) : 0;
    blocks.unshift({ vol, ret, closeNow: close, closeBefore: prevClose });
  }
  const current = blocks[blocks.length - 1];
  const baseline = blocks.slice(0, -1);

  if (current.vol < config.minBlockVolumeUsd) {
    return reject(`last ${blockHours}h volume ${formatUsd(current.vol)} below ${formatUsd(config.minBlockVolumeUsd)}`);
  }

  const baseVols = baseline.map((b) => b.vol);
  const zVolRaw = robustZ(Math.log1p(current.vol), baseVols.map((v) => Math.log1p(v)), NOISE.logVolume);
  const baselineMean = mean(baseVols);
  const volume = {
    z: zVolRaw,
    current: current.vol,
    baselineMedian: median(baseVols),
    baselineMean,
    ratioToMean: baselineMean > 0 ? current.vol / baselineMean : Infinity,
  };

  const zPriceRaw = robustZ(current.ret, baseline.map((b) => b.ret), NOISE.logReturn);
  const price = {
    z: zPriceRaw,
    changePct: (Math.exp(current.ret) - 1) * 100,
    closeNow: current.closeNow,
    closeBefore: current.closeBefore,
  };

  const liquidity = scoreLiquidity(input, blockHours, config.minBaselineBlocks, nowSec);

  const parts: { key: "volume" | "price" | "liquidity"; z: number; w: number }[] = [
    { key: "volume", z: clamp(Math.max(0, zVolRaw), 0, Z_CAP), w: weights.volume },
    { key: "price", z: clamp(Math.abs(zPriceRaw), 0, Z_CAP), w: weights.price },
  ];
  if (liquidity) parts.push({ key: "liquidity", z: clamp(Math.abs(liquidity.z), 0, Z_CAP), w: weights.liquidity });

  const wSum = parts.reduce((a, p) => a + p.w, 0);
  const energy = parts.reduce((a, p) => a + p.w * p.z * p.z, 0);
  const surprise = Math.sqrt(energy / wSum);
  const share = (key: string) => {
    const p = parts.find((x) => x.key === key);
    return p && energy > 0 ? (p.w * p.z * p.z) / energy : 0;
  };

  const direction: MoverComponents["direction"] =
    price.changePct > 0.5 ? "up" : price.changePct < -0.5 ? "down" : "flat";

  // Plain language: compare with "a typical stretch" (the median) and count how many
  // past stretches were at least as extreme, instead of showing sigmas.
  const reasons: Reason[] = [];
  const hrs = `${blockHours} hours`;
  const unit = `${blockHours}-hour`;
  const span = spanLabel(baseline.length * blockHours);
  const typical = volume.baselineMedian;
  const timesTypical = typical > 0 ? current.vol / typical : Infinity;
  if (zVolRaw > 1) {
    reasons.push({
      code: "volume_spike",
      text: Number.isFinite(timesTypical) && timesTypical >= 1.5 ? `Trading is ${formatMultiple(timesTypical)} busier than usual` : "Trading is busier than usual",
      detail: `${formatUsd(current.vol)} traded in the last ${hrs}, vs ${formatUsd(typical)} in a typical ${hrs} this week`,
      weight: share("volume"),
    });
  } else if (zVolRaw < -1) {
    reasons.push({
      code: "volume_drought",
      text: "Trading is unusually quiet",
      detail: `${formatUsd(current.vol)} traded in the last ${hrs}, vs ${formatUsd(typical)} in a typical ${hrs} this week`,
      weight: 0,
    });
  }
  if (Math.abs(zPriceRaw) > 1) {
    const up = current.ret >= 0;
    const bigger = baseline.filter((b) => (up ? b.ret >= current.ret : b.ret <= current.ret)).length;
    reasons.push({
      code: up ? "price_pump" : "price_dump",
      text: `Price ${up ? "jumped" : "fell"} ${formatPct(Math.abs(price.changePct), { signed: false })} in ${hrs}`,
      detail: rarity(bigger, baseline.length, `${unit} ${up ? "rise" : "drop"}`, span),
      weight: share("price"),
    });
  }
  if (liquidity && Math.abs(liquidity.z) > 1) {
    const added = liquidity.changePct >= 0;
    reasons.push({
      code: added ? "liquidity_added" : "liquidity_pulled",
      text: `Liquidity ${added ? "grew" : "dropped"} ${formatPct(Math.abs(liquidity.changePct), { signed: false })} in ${hrs}`,
      detail: added
        ? "More money in its trading pools, so it is easier to trade without moving the price"
        : "Money was pulled out of its trading pools, which can mean holders or the team are exiting",
      weight: share("liquidity"),
    });
  }
  reasons.sort((a, b) => b.weight - a.weight);
  reasons.push({
    code: "liquidity_context",
    text: `${formatUsd(input.reserveUsd)} available to trade`,
    detail: "Total liquidity across its pools. Daybreak skips tokens under $50k, where a few trades can fake a move",
    weight: 0,
  });

  return {
    eligible: true,
    score: surpriseToScore(surprise),
    surprise,
    components: {
      blockHours,
      baselineBlocks: baseline.length,
      volume,
      price,
      liquidity,
      reserveUsd: input.reserveUsd,
      poolAgeHours,
      direction,
    },
    reasons,
  };
}

/** Liquidity-change component from stored snapshots. Returns null until enough history exists. */
function scoreLiquidity(
  input: MoverInput,
  blockHours: number,
  minBaselineBlocks: number,
  nowSec: number,
): MoverComponents["liquidity"] {
  const hist = input.liquidityHistory;
  if (!hist || hist.length < 2) return null;
  const step = blockHours * HOUR;
  const tol = step / 4;
  const sorted = [...hist].filter((p) => p.reserveUsd > 0).sort((a, b) => a.t - b.t);
  // Sample the snapshot nearest to each block boundary, walking back from now.
  const samples: number[] = [];
  for (let k = 0; ; k++) {
    const target = nowSec - k * step;
    let best: LiquidityPoint | undefined;
    for (const p of sorted) if (!best || Math.abs(p.t - target) < Math.abs(best.t - target)) best = p;
    if (!best || Math.abs(best.t - target) > tol) break;
    samples.unshift(best.reserveUsd);
    if (k > 24 * 30) break;
  }
  if (samples.length < minBaselineBlocks + 2) return null;
  const changes: number[] = [];
  for (let i = 1; i < samples.length; i++) changes.push(Math.log(samples[i] / samples[i - 1]));
  const cur = changes[changes.length - 1];
  const z = robustZ(cur, changes.slice(0, -1), NOISE.logLiquidity);
  return { z, changePct: (Math.exp(cur) - 1) * 100, reserveUsd: input.reserveUsd };
}
