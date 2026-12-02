import type { Candle } from "../types";

/** Deterministic PRNG (mulberry32) so fixtures are identical on every run. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const NOW = new Date("2026-12-02T12:00:00Z");
export const NOW_SEC = NOW.getTime() / 1000;

/**
 * `hours` completed hourly candles ending at NOW, with volume ~ `baseVol` (±30%)
 * and price drifting ±1% per hour. `spike` overrides the last `spike.hours` candles.
 */
export function makeCandles(opts: {
  hours: number;
  baseVol: number;
  startPrice?: number;
  seed?: number;
  spike?: { hours: number; volMultiple: number; totalPricePct: number };
}): Candle[] {
  const r = rng(opts.seed ?? 42);
  const out: Candle[] = [];
  let price = opts.startPrice ?? 1;
  for (let i = opts.hours; i >= 1; i--) {
    const t = NOW_SEC - i * 3600;
    const inSpike = opts.spike && i <= opts.spike.hours;
    const o = price;
    if (inSpike) price *= Math.pow(1 + opts.spike!.totalPricePct / 100, 1 / opts.spike!.hours);
    else price *= 1 + (r() - 0.5) * 0.02;
    const v = opts.baseVol * (0.7 + r() * 0.6) * (inSpike ? opts.spike!.volMultiple : 1);
    out.push({ t, o, h: Math.max(o, price), l: Math.min(o, price), c: price, v });
  }
  return out;
}
