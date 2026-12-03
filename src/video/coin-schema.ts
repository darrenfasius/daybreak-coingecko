import { z } from "zod";
import { durationFor, timelineFor, type TimelineEntry } from "./schema";

/**
 * Everything a single-coin video shows, built from the coin page data
 * (lib/market/coin-video.ts), so every number traces back to CoinGecko.
 */

export const COIN_TOPICS = ["price", "holders", "owners", "whales", "traders", "vsbtc", "futures", "insight", "news"] as const;
export type CoinTopic = (typeof COIN_TOPICS)[number];

export const COIN_TOPIC_LABEL: Record<CoinTopic, string> = {
  price: "Price this week",
  holders: "Holder trend",
  owners: "Who owns it",
  whales: "Whale moves",
  traders: "Smart money",
  vsbtc: "Versus Bitcoin",
  futures: "Futures bets",
  insight: "AI insight",
  news: "Latest news",
};

const point = z.tuple([z.number(), z.number()]);

export const CoinVideoDataSchema = z.object({
  date: z.string(),
  generatedAt: z.number(),
  id: z.string(),
  name: z.string(),
  symbol: z.string(),
  /** Same-origin (proxied) logo URL, or null. */
  image: z.string().nullable(),
  rank: z.number().nullable(),
  /** Short plain-language lines for the outro. */
  takeaways: z.array(z.string()),
  price: z
    .object({ price: z.number(), change24hPct: z.number().nullable(), change7dPct: z.number().nullable(), chart: z.array(point), athChangePct: z.number().nullable(), marketCap: z.number().nullable() })
    .nullable(),
  holders: z.object({ now: z.number(), change7dPct: z.number().nullable(), change30dPct: z.number().nullable(), chart: z.array(point) }).nullable(),
  owners: z.object({ top10Share: z.number(), top: z.array(z.object({ label: z.string(), pct: z.number() })) }).nullable(),
  /** `headline` is the same sentence the coin page uses, for the week when available. */
  /** Big on-chain trades in the last `hours`; `lean` says which side won by more than 10%. */
  whales: z
    .object({
      threshold: z.number(),
      hours: z.number(),
      buys: z.object({ count: z.number(), usd: z.number() }),
      sells: z.object({ count: z.number(), usd: z.number() }),
      net: z.number(),
      lean: z.enum(["buying", "selling", "even"]),
      biggest: z.array(z.object({ kind: z.enum(["buy", "sell"]), usd: z.number() })),
    })
    .nullable(),
  /** The most profitable wallets, all time: total profit and whether they've been net sellers. */
  traders: z
    .object({
      count: z.number(),
      totalProfit: z.number(),
      bought: z.number(),
      sold: z.number(),
      habit: z.enum(["selling", "adding", "even"]),
      top: z.array(z.object({ who: z.string(), profit: z.number() })),
    })
    .nullable(),
  vsbtc: z.object({ headline: z.string(), rows: z.array(z.object({ period: z.string(), coin: z.number(), btc: z.number() })) }).nullable(),
  /** `lean`: which way traders are betting, in plain words (from the funding rate). */
  futures: z.object({ openInterest: z.number(), change24hPct: z.number().nullable(), lean: z.string().nullable() }).nullable(),
  insight: z.object({ title: z.string(), description: z.string() }).nullable(),
  news: z.object({ items: z.array(z.object({ title: z.string(), source: z.string().nullable() })) }).nullable(),
});
export type CoinVideoData = z.infer<typeof CoinVideoDataSchema>;

export const CoinVideoPropsSchema = z.object({
  data: CoinVideoDataSchema,
  topics: z.array(z.enum(COIN_TOPICS)),
  format: z.enum(["landscape", "portrait", "square"]),
});
export type CoinVideoProps = z.infer<typeof CoinVideoPropsSchema>;

export function playableCoinTopics(data: CoinVideoData, topics: readonly CoinTopic[]): CoinTopic[] {
  return COIN_TOPICS.filter((t) => topics.includes(t) && data[t] !== null);
}

export function coinVideoTimeline(data: CoinVideoData, topics: readonly CoinTopic[]): TimelineEntry<CoinTopic>[] {
  return timelineFor(playableCoinTopics(data, topics));
}

export function coinVideoDuration(data: CoinVideoData, topics: readonly CoinTopic[]): number {
  return durationFor(playableCoinTopics(data, topics).length);
}
