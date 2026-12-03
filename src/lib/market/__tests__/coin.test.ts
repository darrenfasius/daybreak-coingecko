import { describe, expect, it } from "vitest";
import { circulatingShare, coinTakeaways, topShare, type CoinFacts } from "../coin";

const base: CoinFacts = {
  symbol: "JUP",
  change24hPct: -7.39,
  athChangePct: -88.9,
  holders7dPct: 0.31,
  holders30dPct: 1.2,
  top10Share: 0.61,
  circulating: 3.32e9,
  maxSupply: 10e9,
  totalSupply: 6.86e9,
  vsBtc: { "1W": -4.2 },
};

describe("coinTakeaways", () => {
  const lines = coinTakeaways(base);
  const text = (t: string) => lines.find((l) => l.topic === t)?.text;

  it("writes plain sentences from the facts", () => {
    expect(text("price")).toBe("JUP is down 7.4% today and 89% below its all-time high.");
    expect(text("holders")).toBe("The number of wallets holding JUP grew 0.31% this week (+1.2% over 30 days).");
    expect(text("concentration")).toBe("The 10 largest wallets hold 61% of the supply: ownership is very concentrated.");
    expect(text("supply")).toBe("33% of the supply is circulating; the rest can still enter the market.");
    expect(text("relative")).toBe("JUP lagged Bitcoin by 4.2 points this week.");
  });

  it("grades concentration in four bands", () => {
    const read = (s: number) => coinTakeaways({ ...base, top10Share: s }).find((l) => l.topic === "concentration")!.text;
    expect(read(0.65)).toMatch(/very concentrated/);
    expect(read(0.41)).toMatch(/fairly concentrated/);
    expect(read(0.3)).toMatch(/moderately concentrated/);
    expect(read(0.12)).toMatch(/widely spread/);
  });

  it("omits lines whose data is missing", () => {
    const l = coinTakeaways({ ...base, holders7dPct: null, top10Share: null, circulating: null, vsBtc: {} });
    expect(l.map((x) => x.topic)).toEqual(["price"]);
  });

  it("says when a coin moves with Bitcoin or holders are steady", () => {
    const l = coinTakeaways({ ...base, holders7dPct: 0.01, holders30dPct: null, vsBtc: { "1W": 0.2 } });
    expect(l.find((x) => x.topic === "holders")!.text).toBe("The number of wallets holding JUP held steady this week.");
    expect(l.find((x) => x.topic === "relative")!.text).toBe("JUP moved in line with Bitcoin this week.");
  });
});

describe("helpers", () => {
  it("circulatingShare prefers max supply, falls back to total", () => {
    expect(circulatingShare({ circulating: 50, maxSupply: 100, totalSupply: 80 })).toBe(0.5);
    expect(circulatingShare({ circulating: 40, maxSupply: null, totalSupply: 80 })).toBe(0.5);
    expect(circulatingShare({ circulating: null, maxSupply: 100, totalSupply: 80 })).toBeNull();
  });
  it("topShare sums reported percentages", () => {
    expect(topShare([{ percentage: 24.776 }, { percentage: 10 }, { percentage: NaN }])).toBeCloseTo(0.34776, 9);
    expect(topShare([])).toBeNull();
  });
});
