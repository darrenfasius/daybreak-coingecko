import { describe, expect, it } from "vitest";
import { coinVideoDuration, coinVideoTimeline, playableCoinTopics, COIN_TOPICS } from "../../../video/coin-schema";
import { CROSSFADE, INTRO_FRAMES, OUTRO_FRAMES, SCENE_FRAMES } from "../../../video/schema";
import { buildCoinVideo } from "../coin-video";
import type { CoinPage } from "../data/coin";

const NOW = Date.UTC(2026, 11, 3, 8);
const page: CoinPage = {
  id: "jupiter-exchange-solana",
  symbol: "JUP",
  name: "Jupiter",
  image: "https://coin-images.coingecko.com/coins/images/34188/large/jup.png",
  rank: 77,
  categories: [],
  description: null,
  homepage: null,
  twitter: null,
  asset: {
    id: "jupiter-exchange-solana",
    symbol: "JUP",
    name: "Jupiter",
    image: null,
    price: 0.2216,
    marketCap: 7e8,
    volume24h: 5e7,
    change: { "1D": { pct: -8.1, abs: -0.02 }, "1W": { pct: -4.5, abs: -0.01 } },
    chart: { "1D": [], "1W": [[1, 0.23], [2, 0.2216]], "1M": [] },
  },
  stats: { marketCap: 7e8, fdv: null, volume24h: null, ath: 2, athChangePct: -88.9, athDate: null, change: { "7d": -4.6, "30d": null, "1y": null }, circulating: null, totalSupply: null, maxSupply: null },
  onchain: { network: "solana", address: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" },
  holders: {
    now: 825228,
    change7dPct: -0.3,
    change30dPct: -0.6,
    series: [[1, 830000], [2, 825228]],
    top: [
      { rank: 1, label: null, kind: null, address: "EXJHabcdefHm6T", percentage: 24.78 },
      { rank: 2, label: "Jupiter Team", kind: "locked", address: "61aqzzzzxHXV", percentage: 24.52 },
      { rank: 3, label: "Hot Wallet", kind: "exchange", address: "9WzDxxxxAWWM", percentage: 8.1 },
    ],
    top10Share: 0.65,
    top10Shared: { share: 0.081, kinds: ["exchange"] },
  },
  vsBtc: { "1D": { coin: -8.1, btc: -5.5 }, "1M": { coin: -8.5, btc: -25.7 } },
  openInterest: null,
  insights: [{ title: "Why JUP fell", description: "Because.", postedAt: NOW }],
  news: [],
  takeaways: [{ topic: "price", text: "JUP is down 8.1% today.", tone: "down" }],
  whales: null,
  dexTrades: null,
  traders: null,
  liquidity: null,
  lockedSupply: null,
  safety: null,
};

describe("buildCoinVideo", () => {
  const d = buildCoinVideo(page, NOW);

  it("carries the coin's real numbers through", () => {
    expect(d).toMatchObject({ id: "jupiter-exchange-solana", symbol: "JUP", rank: 77, date: "Thursday, 3 December 2026" });
    expect(d.image).toBe("/api/img?url=" + encodeURIComponent(page.image!));
    expect(d.price).toMatchObject({ price: 0.2216, change24hPct: -8.1, change7dPct: -4.5, athChangePct: -88.9 });
    expect(d.holders).toMatchObject({ now: 825228, change7dPct: -0.3, change30dPct: -0.6 });
    expect(d.takeaways).toEqual(["JUP is down 8.1% today."]);
  });

  it("labels top holders, shortening unlabeled addresses", () => {
    expect(d.owners!.top).toEqual([
      { label: "EXJH…Hm6T", pct: 24.78 },
      { label: "Jupiter Team", pct: 24.52 },
      { label: "Hot Wallet", pct: 8.1 },
    ]);
    expect(d.owners!.shared).toEqual({ share: 0.081, words: "exchange wallets" });
  });

  it("keeps vs-Bitcoin periods in order with plain labels", () => {
    expect(d.vsbtc!.rows.map((r) => r.period)).toEqual(["24 hours", "30 days"]);
    expect(d.vsbtc!.headline).toBe("JUP fell less than Bitcoin over the past 30 days (-8.5% vs -25.7%).");
  });

  it("skips scenes with no data", () => {
    expect(d.futures).toBeNull();
    expect(d.news).toBeNull();
    expect(d.traders).toBeNull();
    expect(playableCoinTopics(d, [...COIN_TOPICS])).toEqual(["price", "holders", "owners", "vsbtc", "insight"]);
  });

  it("times scenes like the market briefing", () => {
    const t = coinVideoTimeline(d, ["price", "futures", "insight"]);
    expect(t.map((x) => x.key)).toEqual(["intro", "price", "insight", "outro"]);
    expect(coinVideoDuration(d, ["price", "futures", "insight"])).toBe(INTRO_FRAMES + 2 * SCENE_FRAMES + OUTRO_FRAMES - 3 * CROSSFADE);
  });
});

describe("buildCoinVideo: smart money", () => {
  const d = buildCoinVideo(
    {
      ...page,
      whales: {
        threshold: 5000,
        hours: 24,
        buys: { count: 21, usd: 270e3 },
        sells: { count: 24, usd: 326e3 },
        net: -56e3,
        biggest: [{ kind: "buy", usd: 27.9e3, at: NOW, wallet: null, dex: null, tx: "a" }],
        text: "",
        tone: "neutral",
      },
      traders: {
        count: 20,
        totalProfit: 617e6,
        bought: 833e6,
        sold: 1.41e9,
        rows: [{ who: "BTRm…Civf", profit: 183e6, bought: 91.9e6, sold: 275e6, holding: null, url: null }],
        text: "",
        tone: "down",
      },
    },
    NOW,
  );
  it("reads the top traders' habit from the summary and keeps whale trades out of the coin video", () => {
    expect(d.traders).toMatchObject({ habit: "selling", totalProfit: 617e6, top: [{ who: "BTRm…Civf", profit: 183e6 }] });
    expect("whales" in d).toBe(false);
    expect(playableCoinTopics(d, ["traders"])).toEqual(["traders"]);
  });
});
