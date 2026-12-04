import { z } from "zod";

export const TOPICS = ["market", "unusual", "bitcoin", "sentiment", "leverage", "flows", "mindshare", "movers", "whales", "trending", "newcoins", "tradfi", "treasuries", "insights"] as const;
export type Topic = (typeof TOPICS)[number];

export const TOPIC_LABEL: Record<Topic, string> = {
  market: "Market overview",
  unusual: "What's unusual today",
  bitcoin: "Bitcoin",
  sentiment: "Fear & Greed",
  leverage: "Leverage",
  flows: "Money flows",
  mindshare: "Narrative mindshare",
  movers: "Top movers",
  whales: "Whale watch",
  trending: "Trending searches",
  newcoins: "New listings",
  tradfi: "Crypto vs TradFi",
  treasuries: "Company treasuries",
  insights: "AI insights & news",
};

export const TOPIC_EMPTY: Partial<Record<Topic, string>> = {
  unusual: "Nothing unusual today",
};

export const FORMATS = {
  landscape: { width: 1920, height: 1080, label: "16:9 · X, YouTube" },
  portrait: { width: 1080, height: 1920, label: "9:16 · Shorts, Reels" },
  square: { width: 1080, height: 1080, label: "1:1 · Feed post" },
} as const;
export type Format = keyof typeof FORMATS;

const point = z.tuple([z.number(), z.number()]);
const row = z.object({ id: z.string(), label: z.string(), value: z.number(), sub: z.string().optional(), delta: z.number().optional() });

export const BriefingDataSchema = z.object({
  date: z.string(),
  generatedAt: z.number(),
  headline: z.string(),
  market: z
    .object({ totalMarketCap: z.number(), changePct: z.number(), changeAbs: z.number(), chart: z.array(point), btcDominance: z.number(), volume24h: z.number() })
    .nullable(),
  unusual: z
    .object({
      items: z.array(z.object({ id: z.string(), kind: z.enum(["narrative", "stablecoins", "attention", "sentiment"]), tone: z.enum(["up", "down"]), headline: z.string(), detail: z.string() })),
    })
    .nullable(),
  bitcoin: z.object({ price: z.number(), changePct: z.number(), chart: z.array(point), rangeLow: z.number(), rangeHigh: z.number() }).nullable(),
  sentiment: z.object({ value: z.number(), label: z.string(), weekAgo: z.number().nullable(), weekAgoLabel: z.string().nullable() }).nullable(),
  leverage: z
    .object({ headline: z.string(), detail: z.string(), openInterest: z.number(), oiChangePct: z.number(), state: z.string() })
    .nullable(),
  flows: z.object({ rows: z.array(row), stablecoinChange: z.number().nullable() }).nullable(),
  mindshare: z.object({ rows: z.array(row) }).nullable(),
  movers: z.object({ gainers: z.array(row), losers: z.array(row) }).nullable(),
  tradfi: z.object({ rows: z.array(row.extend({ kind: z.string() })) }).nullable(),
  whales: z
    .object({
      lead: z.string(),
      rows: z.array(z.object({ id: z.string(), label: z.string(), image: z.string().nullable(), net: z.number(), buys: z.number(), sells: z.number() })),
      biggest: z.object({ label: z.string(), kind: z.enum(["buy", "sell"]), usd: z.number() }).nullable(),
    })
    .nullable(),
  trending: z.object({ rows: z.array(row.extend({ image: z.string().nullable() })) }).nullable(),
  newcoins: z
    .object({ rows: z.array(z.object({ id: z.string(), label: z.string(), name: z.string(), image: z.string().nullable(), price: z.number(), change24h: z.number().nullable(), ageHours: z.number() })) })
    .nullable(),
  treasuries: z
    .object({
      rows: z.array(
        z.object({ id: z.string(), label: z.string(), valueUsd: z.number(), shareOfSupply: z.number(), added: z.number(), reduced: z.number(), unchanged: z.number(), netAdded: z.number() }),
      ),
    })
    .nullable(),
  insights: z
    .object({ items: z.array(z.object({ title: z.string(), description: z.string() })), news: z.array(z.object({ title: z.string(), source: z.string().nullable() })) })
    .nullable(),
});
export type BriefingData = z.infer<typeof BriefingDataSchema>;

export const SoundSchema = z.object({ music: z.boolean(), effects: z.boolean() });
export type Sound = z.infer<typeof SoundSchema>;

export const BriefingPropsSchema = z.object({
  data: BriefingDataSchema,
  topics: z.array(z.enum(TOPICS)),
  format: z.enum(["landscape", "portrait", "square"]),
  sound: SoundSchema,
});
export type BriefingProps = z.infer<typeof BriefingPropsSchema>;

export const FPS = 30;
export const INTRO_FRAMES = 75;
export const OUTRO_FRAMES = 75;
export const SCENE_FRAMES = 150;
export const CROSSFADE = 12;
export const PREMOUNT_FRAMES = 30;

export function playableTopics(data: BriefingData, topics: readonly Topic[]): Topic[] {
  return TOPICS.filter((t) => topics.includes(t) && data[t] !== null);
}

export function briefingDuration(data: BriefingData, topics: readonly Topic[]): number {
  return durationFor(playableTopics(data, topics).length);
}

export interface TimelineEntry<K extends string = Topic> {
  key: "intro" | K | "outro";
  from: number;
  duration: number;
}

export function timelineFor<K extends string>(scenes: readonly K[]): TimelineEntry<K>[] {
  const keys: TimelineEntry<K>["key"][] = ["intro", ...scenes, "outro"];
  let from = 0;
  return keys.map((key) => {
    const duration = key === "intro" ? INTRO_FRAMES : key === "outro" ? OUTRO_FRAMES : SCENE_FRAMES;
    const entry = { key, from, duration };
    from += duration - CROSSFADE;
    return entry;
  });
}

export function durationFor(sceneCount: number): number {
  return INTRO_FRAMES + sceneCount * SCENE_FRAMES + OUTRO_FRAMES - (sceneCount + 1) * CROSSFADE;
}

export function sceneTimeline(data: BriefingData, topics: readonly Topic[]): TimelineEntry[] {
  return timelineFor(playableTopics(data, topics));
}
