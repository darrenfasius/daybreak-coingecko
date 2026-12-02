import { describe, expect, it } from "vitest";
import { scoreNewPools, type NewPoolInput } from "../newPool";
import { NOW, rng } from "./fixtures";

function cohort(size: number): NewPoolInput[] {
  const r = rng(9);
  return Array.from({ length: size }, (_, i) => ({
    id: `pool${i}`,
    reserveUsd: 30_000 + r() * 70_000,
    volumeH6: 20_000 + r() * 60_000,
    uniqueTradersH6: Math.round(80 + r() * 120),
    buysH6: Math.round(200 + r() * 100),
    sellsH6: Math.round(200 + r() * 100),
    createdAt: new Date(NOW.getTime() - (2 + r() * 20) * 3.6e6),
  }));
}

describe("scoreNewPools", () => {
  it("ranks a breakout pool above its cohort with readable reasons", () => {
    const pools = cohort(40);
    pools.push({
      id: "breakout",
      reserveUsd: 210_000,
      volumeH6: 1_100_000,
      uniqueTradersH6: 1240,
      buysH6: 2600,
      sellsH6: 1100,
      createdAt: new Date(NOW.getTime() - 5 * 3.6e6),
    });
    const res = scoreNewPools(pools, NOW);
    const b = res.get("breakout")!;
    expect(b.eligible).toBe(true);
    expect(b.score).toBe(100);
    // Scores are cohort ranks: bounded, and spread across the cohort rather than saturating.
    const scores = [...res.values()].filter((x) => x.eligible).map((x) => x.score);
    expect(Math.max(...scores)).toBeLessThanOrEqual(100);
    expect(scores.filter((x) => x >= 90).length).toBeLessThanOrEqual(5);
    expect(Math.min(...scores)).toBeLessThan(10);
    const texts = b.reasons.map((x) => x.text);
    expect(texts.some((t) => t.startsWith("1,240 unique traders in 6h, top 1% of 41 new Solana pools"))).toBe(true);
    expect(texts.some((t) => t.includes("$1.1M volume on $210k liquidity (5.2x turnover in 6h)"))).toBe(true);
    expect(texts.at(-1)).toBe("Launched 5h ago with $210k liquidity");
  });

  it("gates illiquid, too-young and too-old pools", () => {
    const pools = cohort(20);
    pools.push(
      { id: "dust", reserveUsd: 900, volumeH6: 5e6, uniqueTradersH6: 9000, buysH6: 9000, sellsH6: 1, createdAt: new Date(NOW.getTime() - 3 * 3.6e6) },
      { id: "baby", reserveUsd: 90_000, volumeH6: 5e5, uniqueTradersH6: 900, buysH6: 900, sellsH6: 1, createdAt: new Date(NOW.getTime() - 0.2 * 3.6e6) },
      { id: "old", reserveUsd: 90_000, volumeH6: 5e5, uniqueTradersH6: 900, buysH6: 900, sellsH6: 1, createdAt: new Date(NOW.getTime() - 72 * 3.6e6) },
    );
    const res = scoreNewPools(pools, NOW);
    expect(res.get("dust")!.gate).toMatch(/liquidity/);
    expect(res.get("baby")!.gate).toMatch(/old \(min/);
    expect(res.get("old")!.gate).toMatch(/no longer new/);
  });

  it("refuses to score when the cohort is too small", () => {
    const res = scoreNewPools(cohort(5), NOW);
    for (const r of res.values()) {
      expect(r.eligible).toBe(false);
      expect(r.gate).toMatch(/cohort/);
    }
  });
});
