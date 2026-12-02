import { describe, expect, it } from "vitest";
import { DEFAULT_MOVER_CONFIG, scoreMover } from "../mover";
import { makeCandles, NOW, NOW_SEC } from "./fixtures";

const OLD_POOL = new Date("2026-10-01T00:00:00Z");

describe("scoreMover", () => {
  it("scores a quiet pool low", () => {
    const res = scoreMover({
      candles: makeCandles({ hours: 7 * 24 + 8, baseVol: 20_000 }),
      reserveUsd: 500_000,
      poolCreatedAt: OLD_POOL,
      now: NOW,
    });
    expect(res.eligible).toBe(true);
    expect(res.score).toBeLessThan(55);
  });

  it("scores a 6x volume spike with a +35% move high, with reasons", () => {
    const res = scoreMover({
      candles: makeCandles({
        hours: 7 * 24 + 8,
        baseVol: 20_000,
        spike: { hours: 4, volMultiple: 6, totalPricePct: 35 },
      }),
      reserveUsd: 480_000,
      poolCreatedAt: OLD_POOL,
      now: NOW,
    });
    expect(res.eligible).toBe(true);
    expect(res.score).toBeGreaterThanOrEqual(80);
    expect(res.components.direction).toBe("up");
    expect(res.components.volume!.ratioToMean).toBeGreaterThan(5);
    expect(res.components.volume!.ratioToMean).toBeLessThan(7.5);
    expect(res.components.price!.changePct).toBeCloseTo(35, 0);
    const codes = res.reasons.map((r) => r.code);
    expect(codes).toContain("volume_spike");
    expect(codes).toContain("price_pump");
    expect(res.reasons.at(-1)!.text).toBe("$480k available to trade");
    const vol = res.reasons.find((r) => r.code === "volume_spike")!;
    expect(vol.text).toMatch(/^Trading is \d\.\dx busier than usual$/);
    expect(vol.detail).toMatch(/^\$\d+(\.\d+)?k traded in the last 4 hours, vs \$\d+(\.\d+)?k in a typical 4 hours this week$/);
    const price = res.reasons.find((r) => r.code === "price_pump")!;
    expect(price.text).toBe("Price jumped 35.0% in 4 hours");
    expect(price.detail).toBe("The biggest 4-hour rise in the past 7 days");
    for (const r of res.reasons) expect(`${r.text} ${r.detail ?? ""}`).not.toMatch(/σ/);
  });

  it("is relative to the asset's own baseline, not raw size", () => {
    const big = scoreMover({
      candles: makeCandles({ hours: 7 * 24 + 8, baseVol: 2_000_000, seed: 7 }),
      reserveUsd: 50_000_000,
      poolCreatedAt: OLD_POOL,
      now: NOW,
    });
    const small = scoreMover({
      candles: makeCandles({
        hours: 7 * 24 + 8,
        baseVol: 5_000,
        seed: 7,
        spike: { hours: 4, volMultiple: 8, totalPricePct: -25 },
      }),
      reserveUsd: 120_000,
      poolCreatedAt: OLD_POOL,
      now: NOW,
    });
    expect(small.score).toBeGreaterThan(big.score);
    expect(small.components.direction).toBe("down");
    expect(small.reasons.map((r) => r.code)).toContain("price_dump");
  });

  it("applies the liquidity floor", () => {
    const res = scoreMover({
      candles: makeCandles({ hours: 200, baseVol: 20_000, spike: { hours: 4, volMultiple: 20, totalPricePct: 300 } }),
      reserveUsd: 30_000,
      poolCreatedAt: OLD_POOL,
      now: NOW,
    });
    expect(res.eligible).toBe(false);
    expect(res.score).toBe(0);
    expect(res.gate).toMatch(/liquidity/);
  });

  it("applies the minimum pool age", () => {
    const res = scoreMover({
      candles: makeCandles({ hours: 40, baseVol: 20_000 }),
      reserveUsd: 1_000_000,
      poolCreatedAt: new Date(NOW.getTime() - 40 * 3.6e6),
      now: NOW,
    });
    expect(res.eligible).toBe(false);
    expect(res.gate).toMatch(/pool age/);
  });

  it("requires enough baseline history", () => {
    const res = scoreMover({
      candles: makeCandles({ hours: 30, baseVol: 20_000 }),
      reserveUsd: 1_000_000,
      poolCreatedAt: OLD_POOL,
      now: NOW,
    });
    expect(res.eligible).toBe(false);
    expect(res.gate).toMatch(/baseline/);
  });

  it("ignores the in-progress candle", () => {
    const candles = makeCandles({ hours: 7 * 24 + 8, baseVol: 20_000 });
    const withPartial = [...candles, { t: NOW_SEC - 600, o: 1, h: 99, l: 1, c: 99, v: 1e12 }];
    const a = scoreMover({ candles, reserveUsd: 500_000, poolCreatedAt: OLD_POOL, now: NOW });
    const b = scoreMover({ candles: withPartial, reserveUsd: 500_000, poolCreatedAt: OLD_POOL, now: NOW });
    expect(b.score).toBe(a.score);
  });

  it("adds a liquidity component once snapshot history exists", () => {
    const hist = [];
    for (let k = 30; k >= 0; k--) {
      const reserve = k === 0 ? 300_000 : 500_000 * (1 + (k % 3) * 0.01);
      hist.push({ t: NOW_SEC - k * DEFAULT_MOVER_CONFIG.blockHours * 3600, reserveUsd: reserve });
    }
    const res = scoreMover({
      candles: makeCandles({ hours: 7 * 24 + 8, baseVol: 20_000 }),
      reserveUsd: 300_000,
      poolCreatedAt: OLD_POOL,
      now: NOW,
      liquidityHistory: hist,
    });
    expect(res.components.liquidity).not.toBeNull();
    expect(res.components.liquidity!.changePct).toBeLessThan(-35);
    expect(res.reasons.map((r) => r.code)).toContain("liquidity_pulled");
  });
});

describe("scoreMover noise floor", () => {
  it("does not turn a 1.1x volume on a calm baseline into a big event", () => {
    // Perfectly steady baseline volume, then a block only 10% above it.
    const candles = makeCandles({ hours: 7 * 24 + 8, baseVol: 25_000 }).map((c, i, all) => ({
      ...c,
      v: i >= all.length - 4 ? 27_500 : 25_000,
      c: 1,
      o: 1,
      h: 1,
      l: 1,
    }));
    const res = scoreMover({ candles, reserveUsd: 500_000, poolCreatedAt: OLD_POOL, now: NOW });
    expect(res.eligible).toBe(true);
    expect(res.components.volume!.z).toBeLessThan(1);
    expect(res.score).toBeLessThan(20);
  });
});
