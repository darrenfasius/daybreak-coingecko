import { describe, expect, it } from "vitest";
import type { BucketResult } from "../flows";
import type { FearGreed } from "../sentiment";
import type { Series } from "../series";
import { attentionJumps, buildUnusual, dailyChanges, median, narrativeMoves, sentimentSwing, stablecoinFlow, surprise } from "../unusual";

const DAY = 86_400_000;
const END = Date.UTC(2026, 11, 4);

function dailySeries(start: number, moves: number[]): Series {
  const values = [start];
  for (const m of moves) values.push(values[values.length - 1] * (1 + m / 100));
  return values.map((v, i) => [END - (values.length - 1 - i) * DAY, v] as [number, number]);
}

function bucket(id: string, label: string, series: Series, extra: Partial<BucketResult> = {}): BucketResult {
  const last = series[series.length - 1][1];
  const prev = series[series.length - 2][1];
  return {
    id,
    label,
    members: [],
    excluded: [],
    marketCap: last,
    volume24h: 0,
    volumeShare: null,
    volumeAt: {},
    excludeFromVolumeShare: id === "stablecoins",
    series,
    change: { "1D": { abs: last - prev, pct: (last / prev - 1) * 100 } },
    share: { now: 0 },
    ...extra,
  };
}

const calm = (n: number, size = 1) => Array.from({ length: n }, (_, i) => (i % 2 ? size : -size));

describe("dailyChanges", () => {
  it("returns day-over-day changes, most recent first", () => {
    const s = dailySeries(100, [10, -50]);
    const d = dailyChanges(s);
    expect(d).toHaveLength(2);
    expect(d[0].pct).toBeCloseTo(-50);
    expect(d[0].abs).toBeCloseTo(-55);
    expect(d[1].pct).toBeCloseTo(10);
  });
  it("is empty for an empty series", () => {
    expect(dailyChanges([])).toEqual([]);
  });
});

describe("median and surprise", () => {
  it("computes the median of odd and even lists", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
  it("measures today against the usual size of a daily move", () => {
    const s = surprise(-6, calm(20, 2));
    expect(s).toEqual({ usual: 2, ratio: 3, record: true });
  });
  it("needs enough history", () => {
    expect(surprise(5, [1, 2, 3])).toBeNull();
  });
});

describe("narrativeMoves", () => {
  const btc = bucket("bitcoin", "Bitcoin", dailySeries(1000, [...calm(29), -3]));

  it("flags a narrative moving against Bitcoin far beyond its usual day", () => {
    const quantum = bucket("quantum-resistant", "Quantum-Resistant", dailySeries(100, [...calm(29, 1.5), 25]));
    const [item] = narrativeMoves([btc, quantum]);
    expect(item.headline).toBe("Quantum-Resistant is up 25.0% while Bitcoin is down 3.0%");
    expect(item.detail).toBe("Its biggest one-day move in a month. A usual day moves it about 1.5%.");
    expect(item.tone).toBe("up");
    expect(item.score).toBeCloseTo((25 / 1.5) * 1.5);
  });

  it("uses the live Bitcoin price change when one is given", () => {
    const quantum = bucket("quantum-resistant", "Quantum-Resistant", dailySeries(100, [...calm(29, 1.5), 25]));
    const [item] = narrativeMoves([btc, quantum], -3.2);
    expect(item.headline).toBe("Quantum-Resistant is up 25.0% while Bitcoin is down 3.2%");
  });

  it("describes a same-direction outlier without the Bitcoin comparison", () => {
    const privacy = bucket("privacy", "Privacy", dailySeries(100, [...calm(28, 2), 8, -9]));
    const [item] = narrativeMoves([btc, privacy]);
    expect(item.headline).toBe("Privacy dropped 9.0% today");
    expect(item.detail).toBe("Its biggest one-day move in a month. A usual day moves it about 2.0%.");
  });

  it("ignores normal days, small moves and Bitcoin itself", () => {
    const normal = bucket("ai", "AI", dailySeries(100, [...calm(29, 3), 4]));
    const tiny = bucket("oracles", "Oracles", dailySeries(100, [...calm(29, 0.2), 2.5]));
    expect(narrativeMoves([btc, normal, tiny])).toEqual([]);
  });
});

describe("stablecoinFlow", () => {
  it("flags an outflow far larger than a usual day", () => {
    const usd = (moves: number[]) => {
      const values = [250e9];
      for (const m of moves) values.push(values[values.length - 1] + m);
      return values.map((v, i) => [END - (values.length - 1 - i) * DAY, v] as [number, number]);
    };
    const item = stablecoinFlow(bucket("stablecoins", "Stablecoins", usd([...calm(29, 200e6), -1.2e9])));
    expect(item?.headline).toBe("Stablecoin supply shrank $1.2B today");
    expect(item?.detail).toBe("Cash is leaving crypto faster than usual. The biggest one-day outflow in a month; a usual day moves supply by about $200M.");
    expect(item?.tone).toBe("down");
  });

  it("stays quiet on an ordinary day", () => {
    const s = dailySeries(250e9, [...calm(29, 0.1), 0.1]);
    expect(stablecoinFlow(bucket("stablecoins", "Stablecoins", s))).toBeNull();
  });
});

describe("attentionJumps", () => {
  it("flags a narrative whose share of volume at least doubled", () => {
    const flat = dailySeries(100, calm(30));
    const buckets = [
      bucket("ai-agents", "AI Agents", flat, { volumeAt: { now: 30, "1D": 5 } }),
      bucket("meme", "Memes", flat, { volumeAt: { now: 70, "1D": 95 } }),
      bucket("bitcoin", "Bitcoin", flat, { volumeAt: { now: 1000, "1D": 100 } }),
    ];
    const [item] = attentionJumps(buckets);
    expect(item.headline).toBe("Traders piled into AI Agents");
    expect(item.detail).toContain("from 5.0% to 30.0% since yesterday, about 6.0 times as much");
    expect(attentionJumps(buckets)).toHaveLength(1);
  });
});

describe("sentimentSwing", () => {
  const fg = (values: number[], label: string, fromLabel: string): FearGreed => {
    const history = values.map((v, i) => [END - (values.length - 1 - i) * DAY, v] as [number, number]);
    const value = values[values.length - 1];
    const from = values[values.length - 2];
    return { value, label, history, compare: { "1D": { from, label: fromLabel, delta: value - from, date: "" } }, summary: "" };
  };

  it("flags a big one-day swing in Fear & Greed", () => {
    const values = [...Array.from({ length: 30 }, (_, i) => 50 + (i % 2 ? 2 : 0)), 24];
    const item = sentimentSwing(fg(values, "Extreme fear", "Neutral"));
    expect(item?.headline).toBe("Sentiment swung from neutral to extreme fear in a day");
    expect(item?.tone).toBe("down");
  });

  it("ignores small swings", () => {
    const values = [...Array.from({ length: 30 }, (_, i) => 50 + (i % 2 ? 2 : 0)), 45];
    expect(sentimentSwing(fg(values, "Fear", "Neutral"))).toBeNull();
  });
});

describe("buildUnusual", () => {
  it("ranks the most surprising items first and reports what was checked", () => {
    const btc = bucket("bitcoin", "Bitcoin", dailySeries(1000, [...calm(29), -3]));
    const big = bucket("quantum-resistant", "Quantum-Resistant", dailySeries(100, [...calm(29, 1.5), 25]));
    const smaller = bucket("privacy", "Privacy", dailySeries(100, [...calm(28, 2), 8, -9]));
    const r = buildUnusual({ narratives: [btc, smaller, big], sentiment: null });
    expect(r.items.map((i) => i.id)).toEqual(["narrative-quantum-resistant", "narrative-privacy"]);
    expect(r.checked).toBe(2);
  });

  it("returns nothing when every series behaves normally", () => {
    const btc = bucket("bitcoin", "Bitcoin", dailySeries(1000, calm(30)));
    const ai = bucket("ai", "AI", dailySeries(100, calm(30, 2)));
    expect(buildUnusual({ narratives: [btc, ai], sentiment: null }).items).toEqual([]);
  });
});
