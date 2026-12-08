import { describe, expect, it } from "vitest";
import { briefingDuration, CROSSFADE, INTRO_FRAMES, OUTRO_FRAMES, playableTopics, SCENE_FRAMES, sceneTimeline } from "../../../video/schema";
import { buildBriefing, type BriefingInputs } from "../briefing";
import { computeFlows } from "../flows";
import { readLeverage } from "../leverage";
import type { Series } from "../series";

const H = 3_600_000;
const T0 = Date.UTC(2026, 10, 1);
const series = (f: (i: number) => number): Series => Array.from({ length: 31 * 24 + 1 }, (_, i) => [T0 + i * H, f(i)] as [number, number]);
const member = (id: string, cap: (i: number) => number, vol: (i: number) => number) => ({
  id,
  symbol: id.toUpperCase(),
  name: id,
  image: null,
  volume24h: vol(744),
  marketCaps: series(cap),
  volumes: series(vol),
});

const flows = computeFlows(
  [
    { def: { id: "stablecoins", label: "Stablecoins", excludeFromVolumeShare: true }, members: [member("usdt", (i) => 100e9 + i * 1e6, () => 50e9)] },
    { def: { id: "bitcoin", label: "Bitcoin" }, members: [member("btc", (i) => 1000e9 - i * 1e8, () => 30e9)] },
    { def: { id: "ai", label: "AI" }, members: [member("ai1", (i) => 10e9 + i * 1e6, (i) => 1e9 + i * 1e6)] },
    { def: { id: "meme", label: "Memes" }, members: [member("m1", (i) => 15e9 - i * 2e6, () => 2e9)] },
  ],
  series(() => 1),
);

const base: BriefingInputs = {
  now: Date.UTC(2026, 11, 2, 9),
  overview: {
    totalMarketCap: 2.08e12,
    totalVolume: 65e9,
    volumeChange24hPct: -20,
    change: { "1D": { pct: -3.2, abs: -69e9, fromT: 0 } },
    dominance: { btc: 57.7, eth: 9.8 },
    activeCoins: 1,
    markets: 1,
    chart: { "1D": [[1, 2.15e12], [2, 2.08e12]], "1W": [], "1M": [] },
    updatedAt: 0,
    totalSource: "global",
  },
  bitcoin: {
    id: "bitcoin",
    symbol: "BTC",
    name: "Bitcoin",
    image: null,
    price: 59782,
    marketCap: 1.2e12,
    volume24h: 27e9,
    change: { "1D": { pct: -2.4, abs: -1500 } },
    chart: { "1D": [[1, 61200], [2, 59555], [3, 59782]], "1W": [], "1M": [] },
  },
  sentiment: { value: 22, label: "Extreme fear", history: [], compare: { "1W": { from: 37, label: "Fear", delta: -15, date: "" } }, summary: "" },
  leverage: null,
  flows,
  movers: null,
  tradfi: null,
  digest: [{ topic: "market", text: "The crypto market is down 3.2% today to $2.08T.", tone: "down" }],
};

describe("buildBriefing", () => {
  const d = buildBriefing(base);

  it("carries the real numbers through unchanged", () => {
    expect(d.headline).toBe("The crypto market is down 3.2% today to $2.08T.");
    expect(d.date).toBe("Wednesday, 2 December 2026");
    expect(d.market).toMatchObject({ totalMarketCap: 2.08e12, changePct: -3.2, btcDominance: 57.7 });
    expect(d.bitcoin).toMatchObject({ price: 59782, changePct: -2.4, rangeLow: 59555, rangeHigh: 61200 });
    expect(d.sentiment).toEqual({ value: 22, label: "Extreme fear", weekAgo: 37, weekAgoLabel: "Fear" });
  });

  it("ranks sector flows by % and leaves stablecoins out of the ranking", () => {
    expect(d.flows!.rows.map((r) => r.id)).toEqual(["ai", "bitcoin", "meme"]);
    expect(d.flows!.stablecoinChange).toBeGreaterThan(0);
  });

  it("mindshare excludes Bitcoin, Ethereum and Other L1s and reports point changes", () => {
    const ids = d.mindshare!.rows.map((r) => r.id);
    expect(ids).not.toContain("bitcoin");
    expect(ids).not.toContain("stablecoins");
    expect(d.mindshare!.rows.reduce((a, r) => a + r.value, 0)).toBeCloseTo(100, 6);
    const ai = d.mindshare!.rows.find((r) => r.id === "ai")!;
    expect(ai.sub).toMatch(/^\+\d+\.\d pts$/);
    expect(ai.delta).toBeGreaterThan(0);
  });

  it("marks missing topics as null so the video skips them", () => {
    expect(d.leverage).toBeNull();
    expect(d.movers).toBeNull();
    expect(d.tradfi).toBeNull();
    expect(playableTopics(d, ["market", "leverage", "movers", "sentiment"])).toEqual(["market", "sentiment"]);
  });

  it("keeps a leverage reading when present", () => {
    const withLev = buildBriefing({
      ...base,
      leverage: {
        coins: 25,
        total: 81.9e9,
        change24hPct: -6.2,
        change24hAbs: -5.4e9,
        priceChange24hPct: -1.5,
        weightedFunding: 0.0027,
        fundingText: "",
        headline: readLeverage(-1.5, -6.2),
        rows: [],
      },
    });
    expect(withLev.leverage).toMatchObject({ headline: "Traders betting on a rise are closing their bets", oiChangePct: -6.2 });
  });
});

describe("buildBriefing: trending, new listings, treasuries, insights", () => {
  const d = buildBriefing({
    ...base,
    trending: {
      coins: [
        { id: "a", symbol: "AAA", name: "Alpha", image: "https://coin-images.coingecko.com/a.png", rank: 1, change24h: 12.5 },
        { id: "b", symbol: "BBB", name: "Beta", image: "https://evil.example/b.png", rank: 2, change24h: -3 },
        { id: "c", symbol: "CCC", name: "Gamma", image: null, rank: null, change24h: null },
        { id: "d", symbol: "DDD", name: "Delta", image: null, rank: 4, change24h: 1 },
      ],
      categories: [],
    },
    newcoins: [
      { id: "n1", symbol: "N1", name: "New One", image: null, listedAt: base.now - 5 * 3_600_000, price: 0.01, marketCap: null, volume24h: 2e6, change24h: null },
      { id: "n2", symbol: "N2", name: "New Two", image: null, listedAt: base.now - 30 * 3_600_000, price: 2, marketCap: 1e7, volume24h: 5e6, change24h: 40 },
    ],
    treasuries: [
      { coin: "bitcoin", symbol: "BTC", totalHoldings: 1e6, totalValueUsd: 60e9, shareOfSupply: 5, companies: [], activity: { added: 3, reduced: 1, unchanged: 4, netAdded: 1200 } },
    ],
    insights: { insights: [{ title: "T", description: "D", postedAt: 0, coins: [] }], news: [] },
  });

  it("keeps only trending coins with a 24h change, and proxies only CoinGecko images", () => {
    expect(d.trending!.rows.map((r) => r.id)).toEqual(["a", "b", "d"]);
    expect(d.trending!.rows[0].image).toBe("/api/img?url=" + encodeURIComponent("https://coin-images.coingecko.com/a.png"));
    expect(d.trending!.rows[1].image).toBeNull();
  });

  it("gives new listings their age in hours", () => {
    expect(d.newcoins!.rows.map((r) => r.ageHours)).toEqual([5, 30]);
    expect(d.newcoins!.rows[0].change24h).toBeNull();
  });

  it("carries treasury activity and insights through", () => {
    expect(d.treasuries!.rows[0]).toMatchObject({ label: "BTC", added: 3, reduced: 1, unchanged: 4, netAdded: 1200 });
    expect(d.insights).toEqual({ items: [{ title: "T", description: "D" }], news: [] });
  });

  it("skips these topics when their data is missing", () => {
    const e = buildBriefing(base);
    expect([e.trending, e.newcoins, e.treasuries, e.insights]).toEqual([null, null, null, null]);
  });
});

describe("buildBriefing: what's unusual today", () => {
  const item = (n: number) => ({ id: `narrative-${n}`, kind: "narrative" as const, tone: "up" as const, headline: `Headline ${n}`, detail: `Detail ${n}`, score: 10 - n });

  it("keeps up to three unusual items for the video", () => {
    const d = buildBriefing({ ...base, unusual: { items: [item(1), item(2), item(3), item(4)], checked: 20 } });
    expect(d.unusual?.items.map((x) => x.id)).toEqual(["narrative-1", "narrative-2", "narrative-3"]);
    expect(d.unusual?.items[0]).toEqual({ id: "narrative-1", kind: "narrative", tone: "up", headline: "Headline 1", detail: "Detail 1" });
  });

  it("skips the scene on a calm day", () => {
    expect(buildBriefing({ ...base, unusual: { items: [], checked: 20 } }).unusual).toBeNull();
    expect(buildBriefing(base).unusual).toBeNull();
    expect(playableTopics(buildBriefing(base), ["market", "unusual"])).toEqual(["market"]);
  });
});

describe("briefingDuration", () => {
  it("adds scenes and subtracts one crossfade per join", () => {
    const d = buildBriefing(base);
    const n = playableTopics(d, ["market", "bitcoin", "sentiment"]).length;
    expect(n).toBe(3);
    expect(briefingDuration(d, ["market", "bitcoin", "sentiment"])).toBe(INTRO_FRAMES + 3 * SCENE_FRAMES + OUTRO_FRAMES - 4 * CROSSFADE);
  });
});

describe("sceneTimeline", () => {
  it("starts each scene CROSSFADE frames before the previous one ends, and ends at the total duration", () => {
    const d = buildBriefing(base);
    const t = sceneTimeline(d, ["market", "bitcoin", "leverage"]);
    expect(t.map((x) => x.key)).toEqual(["intro", "market", "bitcoin", "outro"]);
    for (let i = 1; i < t.length; i++) expect(t[i].from).toBe(t[i - 1].from + t[i - 1].duration - CROSSFADE);
    const last = t[t.length - 1];
    expect(last.from + last.duration).toBe(briefingDuration(d, ["market", "bitcoin", "leverage"]));
  });
});
