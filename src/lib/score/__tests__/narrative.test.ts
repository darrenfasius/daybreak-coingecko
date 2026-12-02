import { describe, expect, it } from "vitest";
import { scoreNarratives, type SectorSeries } from "../narrative";
import { rng } from "./fixtures";

const DAYS = 31;

function series(seed: number, start: number, lastDayPct = 0, beta = 1): { mc: number[]; sol: number[] } {
  const r = rng(seed);
  const sol: number[] = [100];
  const mc: number[] = [start];
  for (let d = 1; d < DAYS; d++) {
    const solRet = (r() - 0.5) * 0.06;
    sol.push(sol[d - 1] * Math.exp(solRet));
    const idio = d === DAYS - 1 ? Math.log(1 + lastDayPct / 100) : (r() - 0.5) * 0.02;
    mc.push(mc[d - 1] * Math.exp(beta * solRet + idio));
  }
  return { mc, sol };
}

describe("scoreNarratives", () => {
  it("flags a sector that breaks away from SOL, not one that tracks it", () => {
    const ai = series(1, 400e6, 9);
    const depin = series(1, 300e6, 0);
    const sectors: SectorSeries[] = [
      { id: "ai", label: "AI", members: 10, marketCaps: ai.mc },
      { id: "depin", label: "DePIN", members: 8, marketCaps: depin.mc },
    ];
    const res = scoreNarratives(sectors, ai.sol);
    const a = res.get("ai")!;
    const d = res.get("depin")!;
    expect(a.eligible).toBe(true);
    expect(a.score).toBeGreaterThanOrEqual(85);
    expect(d.score).toBeLessThan(a.score);
    expect(a.components!.dayRelPct).toBeCloseTo(9, 0);
    const day = a.reasons.find((r) => r.code === "sector_outperform")!;
    expect(day.text).toMatch(/^Beat SOL by 9\.\d% today$/);
    expect(day.detail).toBe("The biggest daily lead over SOL in the past 29 days");
    for (const r of a.reasons) expect(`${r.text} ${r.detail ?? ""}`).not.toMatch(/σ/);
    expect(a.components!.share + d.components!.share).toBeCloseTo(1, 6);
    expect(a.components!.relIndex).toHaveLength(DAYS);
  });

  it("catches a steady weekly rotation even when today is quiet", () => {
    const r = rng(5);
    const sol: number[] = [100];
    const rot: number[] = [500e6];
    const flat: number[] = [500e6];
    for (let d = 1; d < DAYS; d++) {
      const solRet = (r() - 0.5) * 0.06;
      sol.push(sol[d - 1] * Math.exp(solRet));
      const drift = d >= DAYS - 7 && d < DAYS - 1 ? 0.045 : 0; // +4.5%/day vs SOL for 6 days, flat today
      rot.push(rot[d - 1] * Math.exp(solRet + drift + (r() - 0.5) * 0.01));
      flat.push(flat[d - 1] * Math.exp(solRet + (r() - 0.5) * 0.01));
    }
    const res = scoreNarratives(
      [
        { id: "rwa", label: "RWA", members: 7, marketCaps: rot },
        { id: "meme", label: "Meme", members: 10, marketCaps: flat },
      ],
      sol,
    );
    const rwa = res.get("rwa")!;
    expect(Math.abs(rwa.components!.dayRelPct)).toBeLessThan(1);
    expect(rwa.components!.weekRelPct).toBeGreaterThan(25);
    expect(rwa.reasons[0].code).toBe("sector_week_outperform");
    expect(rwa.score).toBeGreaterThan(res.get("meme")!.score + 30);
    expect(rwa.components!.share).toBeGreaterThan(rwa.components!.shareWeekAgo);
  });

  it("gates small sectors and short histories", () => {
    const s = series(2, 5e6);
    const res = scoreNarratives(
      [
        { id: "tiny", label: "Tiny", members: 5, marketCaps: s.mc },
        { id: "few", label: "Few", members: 2, marketCaps: s.mc.map((x) => x * 100) },
      ],
      s.sol,
    );
    expect(res.get("tiny")!.gate).toMatch(/market cap/);
    expect(res.get("few")!.gate).toMatch(/tokens tracked/);
  });
});
