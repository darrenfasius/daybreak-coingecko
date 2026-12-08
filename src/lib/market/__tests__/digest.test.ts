import { describe, expect, it } from "vitest";
import { buildDigest } from "../digest";
import { readLeverage } from "../leverage";

describe("buildDigest", () => {
  const lines = buildDigest({
    market: { totalMarketCap: 2.0814e12, changePct: -3.29 },
    bitcoin: { price: 59690, changePct: -2.51 },
    sentiment: { value: 22, label: "Extreme fear", weekAgo: 37, weekAgoLabel: "Fear" },
    leverage: { reading: readLeverage(-2.4, -6.25), oiChangePct: -6.25 },
    flows: {
      period: "1D",
      buckets: [
        { id: "stablecoins", label: "Stablecoins", change: { "1D": { abs: 0.4e9, pct: 0.15 } } },
        { id: "bitcoin", label: "Bitcoin", change: { "1D": { abs: -31.2e9, pct: -2.53 } } },
        { id: "rwa", label: "Real-world assets", change: { "1D": { abs: 0.1e9, pct: 0.19 } } },
        { id: "ai", label: "AI", change: { "1D": { abs: -0.5e9, pct: -4.2 } } },
      ],
    },
  });
  const text = (topic: string) => lines.find((l) => l.topic === topic)!.text;

  it("writes plain sentences with the real numbers", () => {
    expect(text("market")).toBe("The crypto market is down 3.3% today to $2.08T.");
    expect(text("bitcoin")).toBe("Bitcoin is down 2.5% at $59,690.");
    expect(text("sentiment")).toBe("Sentiment reads extreme fear at 22 out of 100, down from fear (37) a week ago.");
    expect(text("leverage")).toBe("Traders betting on a rise are closing their bets, and money in futures bets fell 6.3% in 24 hours.");
    expect(text("flows")).toBe(
      "Real-world assets held up best (+0.2%) and AI did worst (-4.2%); stablecoin supply grew by $400M, fresh cash coming in.",
    );
  });

  it("compares sentiment with the real reading a week ago", () => {
    const sentence = (value: number, weekAgo: number, weekAgoLabel: string) =>
      buildDigest({ sentiment: { value, label: "Extreme fear", weekAgo, weekAgoLabel } })[0].text;
    expect(sentence(12, 22, "Extreme fear")).toBe("Sentiment reads extreme fear at 12 out of 100, down from 22 a week ago.");
    expect(sentence(12, 12.3, "Extreme fear")).toBe("Sentiment reads extreme fear at 12 out of 100, the same as a week ago.");
  });

  it("tags tone for color", () => {
    expect(lines.find((l) => l.topic === "market")!.tone).toBe("down");
    expect(lines.find((l) => l.topic === "flows")!.tone).toBe("up");
  });

  it("skips quiet leverage and missing inputs", () => {
    const l = buildDigest({ leverage: { reading: readLeverage(0.1, 0.5), oiChangePct: 0.5 } });
    expect(l).toEqual([]);
  });
});
