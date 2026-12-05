import { describe, expect, it } from "vitest";
import { aggregateOi, readFunding, readLeverage, STATE_TAG, tallyStates } from "../leverage";
import { buildFearGreed, fngLabel } from "../sentiment";

describe("readLeverage", () => {
  it("maps the four price/OI quadrants", () => {
    expect(readLeverage(3, 5).state).toBe("new_longs");
    expect(readLeverage(3, -5).state).toBe("short_squeeze");
    expect(readLeverage(-3, 5).state).toBe("new_shorts");
    expect(readLeverage(-3, -5).state).toBe("long_flush");
  });
  it("calls a big OI drop with falling price forced selling, never 'liquidations data'", () => {
    const r = readLeverage(-2.2, -9.2);
    expect(r.headline).toMatch(/^Forced selling/);
    expect(r.detail).toContain("fell 9.2%");
    expect(readLeverage(-2.2, -3).headline).toBe("Traders betting on a rise are closing their bets");
  });
  it("treats small moves as quiet", () => {
    expect(readLeverage(0.3, 1).state).toBe("quiet");
  });
});

describe("readFunding", () => {
  it("describes funding direction", () => {
    expect(readFunding(0.05)).toMatch(/Far more traders are betting on a rise/);
    expect(readFunding(0.0073)).toBe("Slightly more traders are betting on a rise");
    expect(readFunding(0)).toMatch(/about balanced/);
    expect(readFunding(-0.02)).toBe("Far more traders are betting on a fall");
  });
});

describe("aggregateOi", () => {
  it("reconstructs yesterday's total from each asset's own change", () => {
    const r = aggregateOi([
      { id: "a", symbol: "A", openInterest: 90, oiChange24hPct: -10, priceChange24hPct: 0, fundingRate: 0.01 },
      { id: "b", symbol: "B", openInterest: 110, oiChange24hPct: 10, priceChange24hPct: 0, fundingRate: -0.01 },
    ]);
    expect(r.total).toBe(200);
    expect(r.change24hAbs).toBeCloseTo(200 - 200, 9);
    expect(r.change24hPct).toBeCloseTo(0, 9);
    expect(r.weightedFunding).toBeCloseTo((0.01 * 90 - 0.01 * 110) / 200, 12);
  });
  it("weights funding only over coins that report a funding rate", () => {
    const r = aggregateOi([
      { id: "a", symbol: "A", openInterest: 100, oiChange24hPct: 0, priceChange24hPct: 0, fundingRate: 0.02 },
      { id: "b", symbol: "B", openInterest: 300, oiChange24hPct: 0, priceChange24hPct: 0, fundingRate: NaN },
    ]);
    expect(r.total).toBe(400);
    expect(r.weightedFunding).toBeCloseTo(0.02, 12);
  });
});

describe("fear & greed", () => {
  it("labels bands", () => {
    expect(fngLabel(17)).toBe("Extreme fear");
    expect(fngLabel(50)).toBe("Neutral");
    expect(fngLabel(80)).toBe("Extreme greed");
  });
  it("compares by calendar date: yesterday is the previous UTC day's reading", () => {
    const D = 86_400_000;
    const midnight = Date.UTC(2026, 11, 2);
    const pts: [number, number, string][] = Array.from({ length: 31 }, (_, i) => [midnight - (30 - i) * D, 30 - i + 10, ""]);
    for (const hour of [1, 11, 13, 23]) {
      const fg = buildFearGreed(pts, { value: 22 }, midnight + hour * 3_600_000)!;
      expect(fg.compare["1D"]).toMatchObject({ from: 11, date: "2026-12-01" });
      expect(fg.compare["1W"]).toMatchObject({ from: 17, date: "2026-11-25" });
      expect(fg.compare["1M"]).toMatchObject({ from: 40, date: "2026-11-02" });
    }
    const fg = buildFearGreed(pts, { value: 22 }, midnight + 15 * 3_600_000)!;
    expect(fg.value).toBe(22);
    expect(fg.label).toBe("Extreme fear");
    expect(fg.summary).toBe("Extreme fear for a week now (17 a week ago).");
  });
  it("leaves a comparison out when that day is missing", () => {
    const fg = buildFearGreed([[Date.UTC(2026, 11, 2), 30, ""]], { value: 30 }, Date.UTC(2026, 11, 2, 12))!;
    expect(fg.compare).toEqual({});
    expect(fg.summary).toBe("Fear.");
  });
});

describe("tallyStates", () => {
  it("counts each state, most common first", () => {
    expect(tallyStates(["long_flush", "quiet", "long_flush", "new_shorts", "long_flush"])).toEqual([
      { state: "long_flush", count: 3 },
      { state: "quiet", count: 1 },
      { state: "new_shorts", count: 1 },
    ]);
  });
  it("has a plain tag for every state", () => {
    for (const s of ["new_longs", "short_squeeze", "new_shorts", "long_flush", "quiet"] as const) expect(STATE_TAG[s].length).toBeGreaterThan(0);
  });
});
