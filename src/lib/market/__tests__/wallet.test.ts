import { describe, expect, it } from "vitest";
import { buildWalletView, holdersChange, valueChangeFromPct, type HoldingInput } from "../wallet";

const h = (o: Partial<HoldingInput>): HoldingInput => ({
  network: "solana",
  address: o.symbol ?? "x",
  symbol: "X",
  name: "X",
  coingeckoId: null,
  balance: 1,
  priceUsd: 1,
  valueUsd: 100,
  change24hPct: 0,
  reserveUsd: 1e6,
  ...o,
});

describe("valueChangeFromPct", () => {
  it("recovers yesterday's value from today's value and the % move", () => {
    expect(valueChangeFromPct(110, 10)).toBeCloseTo(10, 9);
    expect(valueChangeFromPct(90, -10)).toBeCloseTo(-10, 9);
    expect(valueChangeFromPct(100, null)).toBeNull();
    expect(valueChangeFromPct(100, -100)).toBeNull();
  });
});

describe("buildWalletView", () => {
  const v = buildWalletView([
    h({ symbol: "BONK", valueUsd: 900, change24hPct: -10 }),
    h({ symbol: "SOL", valueUsd: 110, change24hPct: 10 }),
    h({ symbol: "DUST", valueUsd: 0.5, change24hPct: 50 }),
    h({ symbol: "THIN", valueUsd: 20, change24hPct: null, reserveUsd: 2_000 }),
  ]);

  it("drops dust, sorts by value and computes shares", () => {
    expect(v.holdings.map((x) => x.symbol)).toEqual(["BONK", "SOL", "THIN"]);
    expect(v.totalUsd).toBe(1030);
    expect(v.holdings.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1, 9);
  });

  it("sums today's change from price moves", () => {
    expect(v.change24hUsd).toBeCloseTo(-100 + 10, 9);
    expect(v.change24hPct).toBeCloseTo((-90 / (1030 + 90)) * 100, 9);
  });

  it("flags thin liquidity", () => {
    expect(v.holdings.find((x) => x.symbol === "THIN")!.lowLiquidity).toBe(true);
    expect(v.holdings.find((x) => x.symbol === "BONK")!.lowLiquidity).toBe(false);
  });

  it("writes a plain summary with the real numbers", () => {
    expect(v.summary).toBe("Your holdings are down $90 (8.0%) today from price moves. Biggest move: BONK -$100 (-10.0%). 87% of the value is in BONK.");
  });

  it("picks the biggest move by dollars, not by % on a tiny holding", () => {
    const w = buildWalletView([h({ symbol: "BIG", valueUsd: 1_000_000, change24hPct: -3 }), h({ symbol: "TINY", valueUsd: 3, change24hPct: -40 })]);
    expect(w.summary).toContain("Biggest move: BIG");
  });

  it("handles an empty wallet", () => {
    expect(buildWalletView([]).summary).toBe("No holdings worth $1 or more on this network.");
  });
});

describe("holdersChange", () => {
  it("compares the last and first holder counts", () => {
    expect(holdersChange([{ t: 1, holders: 1000 }, { t: 2, holders: 1050 }])).toBeCloseTo(5, 9);
    expect(holdersChange([{ t: 1, holders: 1000 }])).toBeNull();
  });
});
