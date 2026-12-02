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
    // Plain language: what happened, then how it compares, no jargon like "turnover" or "cohort".
    const byCode = (c: string) => b.reasons.find((x) => x.code === c)!;
    expect(byCode("trader_rush").text).toBe("1,240 different wallets traded it in its first 5h");
    expect(byCode("trader_rush").detail).toBe("More traders than any of the other 40 Solana pools launched in the last 2 days");
    expect(byCode("high_turnover").text).toBe("$1.1M traded through a $210k pool");
    expect(byCode("high_turnover").detail).toMatch(/^That is 5\.2x the pool's size, busier than (any of the other 40|\d+% of the other 40) new pools$/);
    expect(b.reasons.at(-1)).toMatchObject({ text: "Launched 5h ago", detail: "$210k available to trade right now" });
    for (const r of b.reasons) expect(`${r.text} ${r.detail ?? ""}`).not.toMatch(/σ|cohort|turnover|unique traders/);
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
