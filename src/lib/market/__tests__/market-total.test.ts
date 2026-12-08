import { describe, expect, it } from "vitest";
import { pickMarketTotal, topCoinsChange } from "../market-total";
import type { Series } from "../series";

const H = 3_600_000;
const NOW = 1_800_000_000_000;
const hourly = (from: number, to: number): Series => Array.from({ length: 25 }, (_, i) => [NOW - 1.5 * H - (24 - i) * H, from + ((to - from) * i) / 24]);
const top = (pct: number) => [
  { marketCap: 900, change24hPct: pct },
  { marketCap: 100, change24hPct: pct },
];

describe("topCoinsChange", () => {
  it("weights each coin's 24h change by its market value", () => {
    expect(topCoinsChange([{ marketCap: 110, change24hPct: 10 }, { marketCap: 90, change24hPct: -10 }])).toBeCloseTo((200 / 200 - 1) * 100, 9);
    expect(topCoinsChange(top(-1))).toBeCloseTo(-1, 9);
  });

  it("skips coins without a value or a change", () => {
    expect(topCoinsChange([{ marketCap: null, change24hPct: 5 }, { marketCap: 100, change24hPct: null }])).toBeNull();
  });
});

describe("pickMarketTotal", () => {
  it("uses CoinGecko's global total when it agrees with the top coins", () => {
    const r = pickMarketTotal({ global: { total: 1.7e12, change24hPct: -1.2, at: NOW }, day: hourly(1.72e12, 1.7e12), top: top(-0.5) });
    expect(r).toMatchObject({ source: "global", total: 1.7e12, change24hPct: -1.2 });
  });

  it("falls back to the hourly chart when the global total disagrees with the top coins", () => {
    const r = pickMarketTotal({ global: { total: 1.729e12, change24hPct: -4.08, at: NOW }, day: hourly(1.8e12, 1.79e12), top: top(-0.83) });
    expect(r?.source).toBe("chart");
    expect(r?.total).toBe(1.79e12);
    expect(r?.at).toBe(NOW - 1.5 * H);
    expect(r?.change24hPct).toBeCloseTo((1.79 / 1.8 - 1) * 100, 9);
  });

  it("keeps a real crash that the top coins confirm", () => {
    const r = pickMarketTotal({ global: { total: 1.6e12, change24hPct: -8, at: NOW }, day: hourly(1.74e12, 1.62e12), top: top(-7.5) });
    expect(r).toMatchObject({ source: "global", change24hPct: -8 });
  });

  it("keeps the chart's total but drops the change when the chart's change disagrees with the top coins too", () => {
    const r = pickMarketTotal({ global: { total: 1.729e12, change24hPct: -4.08, at: NOW }, day: hourly(1.8031e12, 1.8118e12), top: top(-0.83) });
    expect(r).toMatchObject({ source: "chart", total: 1.8118e12, change24hPct: null });
  });

  it("gives up when the chart is too old to stand in", () => {
    const old = hourly(1.8e12, 1.79e12).map(([t, v]) => [t - 6 * H, v] as [number, number]);
    expect(pickMarketTotal({ global: { total: 1.7e12, change24hPct: -4, at: NOW }, day: old, top: top(-0.5) })).toBeNull();
  });
});
