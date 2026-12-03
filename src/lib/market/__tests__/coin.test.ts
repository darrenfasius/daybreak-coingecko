import { describe, expect, it } from "vitest";
import { circulatingShare, coinTakeaways, compareToBtc, topShare, type CoinFacts } from "../coin";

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
  vsBtc: { "1W": { coin: -8.2, btc: -4 } },
};

describe("coinTakeaways", () => {
  const lines = coinTakeaways(base);
  const text = (t: string) => lines.find((l) => l.topic === t)?.text;

  it("writes plain sentences from the facts", () => {
    expect(text("price")).toBe("JUP is down 7.4% today and 89% below its all-time high.");
    expect(text("holders")).toBe("The number of wallets holding JUP grew 0.31% this week (+1.2% over 30 days).");
    expect(text("concentration")).toBe("The 10 largest wallets hold 61% of the supply: ownership is very concentrated.");
    expect(text("supply")).toBe("33% of all JUP is already in circulation; the other 67% can still be released over time.");
    expect(text("relative")).toBe("JUP fell more than Bitcoin this week (-8.2% vs -4.0%).");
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
    const l = coinTakeaways({ ...base, holders7dPct: 0.01, holders30dPct: null, vsBtc: { "1W": { coin: -5.2, btc: -5.4 } } });
    expect(l.find((x) => x.topic === "holders")!.text).toBe("The number of wallets holding JUP held steady this week.");
    expect(l.find((x) => x.topic === "relative")!.text).toBe("JUP moved about the same as Bitcoin this week (-5.2% vs -5.4%).");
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

describe("compareToBtc", () => {
  it("says which way each moved, with both numbers", () => {
    expect(compareToBtc("SOL", -3.6, -5.7, "1W")).toBe("SOL fell less than Bitcoin this week (-3.6% vs -5.7%).");
    expect(compareToBtc("SOL", 4, 1, "1D")).toBe("SOL rose more than Bitcoin today (+4.0% vs +1.0%).");
    expect(compareToBtc("SOL", 2, -1, "1M")).toBe("SOL rose while Bitcoin fell over the past 30 days (+2.0% vs -1.0%).");
    expect(compareToBtc("SOL", -2, 1, "1W")).toBe("SOL fell while Bitcoin rose this week (-2.0% vs +1.0%).");
  });
});
