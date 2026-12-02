import { z } from "zod";

/**
 * Everything a daily briefing video shows. Built on the server from the same loaders as
 * the Today page (see lib/market/briefing.ts), so every number traces back to CoinGecko.
 * Plain JSON: it is passed as Remotion input props to both the Player and the renderer.
 */

export const TOPICS = ["market", "bitcoin", "sentiment", "leverage", "flows", "mindshare", "movers", "tradfi"] as const;
export type Topic = (typeof TOPICS)[number];

export const TOPIC_LABEL: Record<Topic, string> = {
  market: "Market overview",
  bitcoin: "Bitcoin",
  sentiment: "Fear & Greed",
  leverage: "Leverage",
  flows: "Money flows",
  mindshare: "Narrative mindshare",
  movers: "Top movers",
  tradfi: "Crypto vs TradFi",
};

export const FORMATS = {
  landscape: { width: 1920, height: 1080, label: "16:9 · X, YouTube" },
  portrait: { width: 1080, height: 1920, label: "9:16 · Shorts, Reels" },
  square: { width: 1080, height: 1080, label: "1:1 · Feed post" },
} as const;
export type Format = keyof typeof FORMATS;

const point = z.tuple([z.number(), z.number()]);
/** `delta` is a numeric change shown next to the value (e.g. attention share change in points). */
const row = z.object({ id: z.string(), label: z.string(), value: z.number(), sub: z.string().optional(), delta: z.number().optional() });

export const BriefingDataSchema = z.object({
  date: z.string(),
  generatedAt: z.number(),
  headline: z.string(),
  market: z
    .object({ totalMarketCap: z.number(), changePct: z.number(), changeAbs: z.number(), chart: z.array(point), btcDominance: z.number(), volume24h: z.number() })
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
});
export type BriefingData = z.infer<typeof BriefingDataSchema>;

export const BriefingPropsSchema = z.object({
  data: BriefingDataSchema,
  topics: z.array(z.enum(TOPICS)),
  format: z.enum(["landscape", "portrait", "square"]),
});
export type BriefingProps = z.infer<typeof BriefingPropsSchema>;

/** Scene lengths in frames at 30fps. */
export const FPS = 30;
export const INTRO_FRAMES = 75;
export const OUTRO_FRAMES = 75;
export const SCENE_FRAMES = 150;
/** Frames each scene overlaps the next for the crossfade. */
export const CROSSFADE = 12;

/** Topics that have data, in the canonical order, so a briefing never shows an empty scene. */
export function playableTopics(data: BriefingData, topics: readonly Topic[]): Topic[] {
  return TOPICS.filter((t) => topics.includes(t) && data[t] !== null);
}

export function briefingDuration(data: BriefingData, topics: readonly Topic[]): number {
  const n = playableTopics(data, topics).length;
  // Scenes overlap by CROSSFADE at each of the n+1 joins (intro→…→outro).
  return INTRO_FRAMES + n * SCENE_FRAMES + OUTRO_FRAMES - (n + 1) * CROSSFADE;
}

export interface TimelineEntry {
  key: "intro" | Topic | "outro";
  from: number;
  duration: number;
}

/** When each scene starts. Scenes overlap by CROSSFADE frames for the crossfade. */
export function sceneTimeline(data: BriefingData, topics: readonly Topic[]): TimelineEntry[] {
  const keys: TimelineEntry["key"][] = ["intro", ...playableTopics(data, topics), "outro"];
  let from = 0;
  return keys.map((key) => {
    const duration = key === "intro" ? INTRO_FRAMES : key === "outro" ? OUTRO_FRAMES : SCENE_FRAMES;
    const entry = { key, from, duration };
    from += duration - CROSSFADE;
    return entry;
  });
}
