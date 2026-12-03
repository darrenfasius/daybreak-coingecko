import { describe, expect, it } from "vitest";
import type { BucketResult, MemberResult } from "../flows";
import { buildStablecoins } from "../stablecoins";

const H = 3_600_000;
const T0 = Date.UTC(2026, 10, 2);
const member = (symbol: string, marketCap: number, change: MemberResult["change"]): MemberResult => ({
  id: symbol.toLowerCase(),
  symbol: symbol.toLowerCase(),
  name: symbol,
  image: null,
  marketCap,
  volume24h: 0,
  change,
});

const bucket = (over: Partial<BucketResult> = {}): BucketResult => ({
  id: "stablecoins",
  label: "Stablecoins",
  members: [member("USDC", 68e9, { "1D": -0.6, "1W": -1.35 }), member("USDT", 173e9, { "1D": -0.16, "1W": -0.5 }), member("USD1", 2.4e9, { "1D": -1.8, "1W": -16.7 })],
  excluded: [],
  marketCap: 243.4e9,
  volume24h: 0,
  volumeShare: null,
  volumeAt: {},
  excludeFromVolumeShare: true,
  series: Array.from({ length: 31 * 24 + 1 }, (_, i) => [T0 + i * H, 250e9 - i * 1e7] as [number, number]),
  change: { "1D": { abs: -822e6, pct: -0.305 }, "1W": { abs: 1.7e9, pct: 0.7 }, "1M": { abs: 50e6, pct: 0.02 } },
  share: { now: 0.1 },
  ...over,
});

describe("buildStablecoins", () => {
  const v = buildStablecoins(bucket())!;

  it("sorts coins by supply and turns each coin's % change into dollars", () => {
    expect(v.rows.map((r) => r.symbol)).toEqual(["USDT", "USDC", "USD1"]);
    expect(v.total).toBe(243.4e9);
    expect(v.rows[1].change["1D"]!.abs).toBeCloseTo(68e9 - 68e9 / (1 - 0.006), 0);
  });

  it("explains shrinking supply as dollars leaving, and names the biggest change in dollars", () => {
    expect(v.periods["1D"]!.tone).toBe("down");
    expect(v.periods["1D"]!.text).toBe("Stablecoin supply shrank $822M (-0.30%) today: dollars were redeemed and left crypto. Biggest change: USDC -$410M (-0.60%).");
  });

  it("explains growing supply as new dollars minted", () => {
    expect(v.periods["1W"]!.tone).toBe("up");
    expect(v.periods["1W"]!.text).toMatch(/^Stablecoin supply grew \$1\.7B \(\+0\.70%\) this week: new dollars were minted, ready to buy crypto\./);
  });

  it("calls tiny moves flat and skips periods without data", () => {
    expect(v.periods["1M"]!.tone).toBe("neutral");
    expect(v.periods["1M"]!.text).toMatch(/^Stablecoin supply barely moved over the past 30 days\./);
    expect(buildStablecoins(bucket({ change: { "1D": { abs: 1, pct: 0 } } }))!.periods["1W"]).toBeUndefined();
  });

  it("gives each period the matching slice of the supply chart", () => {
    const day = v.periods["1D"]!.series;
    expect(day[day.length - 1][0] - day[0][0]).toBe(24 * H);
  });

  it("returns null with no stablecoins", () => {
    expect(buildStablecoins(bucket({ members: [], marketCap: 0 }))).toBeNull();
  });
});
