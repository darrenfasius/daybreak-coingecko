import type { ReactNode } from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { Background, Footer } from "./Chrome";
import { SceneFrame } from "./motion";
import { Soundtrack } from "./Soundtrack";
import {
  BitcoinScene,
  FlowsScene,
  InsightsScene,
  IntroScene,
  LeverageScene,
  MarketScene,
  MindshareScene,
  MoversScene,
  NewCoinsScene,
  OutroScene,
  SentimentScene,
  TradfiScene,
  TreasuriesScene,
  TrendingScene,
  WhaleWatchScene,
} from "./scenes";
import { CROSSFADE, sceneTimeline, type BriefingProps, type TimelineEntry, type Topic } from "./schema";

function topicScene(topic: Topic, d: BriefingProps["data"]): ReactNode {
  switch (topic) {
    case "market":
      return d.market && <MarketScene d={d.market} />;
    case "bitcoin":
      return d.bitcoin && <BitcoinScene d={d.bitcoin} />;
    case "sentiment":
      return d.sentiment && <SentimentScene d={d.sentiment} />;
    case "leverage":
      return d.leverage && <LeverageScene d={d.leverage} />;
    case "flows":
      return d.flows && <FlowsScene d={d.flows} />;
    case "mindshare":
      return d.mindshare && <MindshareScene d={d.mindshare} />;
    case "movers":
      return d.movers && <MoversScene d={d.movers} />;
    case "tradfi":
      return d.tradfi && <TradfiScene d={d.tradfi} />;
    case "whales":
      return d.whales && <WhaleWatchScene d={d.whales} />;
    case "trending":
      return d.trending && <TrendingScene d={d.trending} />;
    case "newcoins":
      return d.newcoins && <NewCoinsScene d={d.newcoins} />;
    case "treasuries":
      return d.treasuries && <TreasuriesScene d={d.treasuries} />;
    case "insights":
      return d.insights && <InsightsScene d={d.insights} />;
  }
}

/**
 * The daily briefing: intro → one scene per chosen topic → outro, each crossfading
 * into the next. Total length matches briefingDuration() in schema.ts.
 */
export function Briefing({ data, topics, sound }: BriefingProps) {
  const timeline = sceneTimeline(data, topics);
  const node = (key: TimelineEntry["key"]) =>
    key === "intro" ? <IntroScene data={data} /> : key === "outro" ? <OutroScene data={data} /> : topicScene(key, data);
  return (
    <AbsoluteFill>
      <Background />
      {timeline.map((s) => (
        <Sequence key={s.key} from={s.from} durationInFrames={s.duration} layout="none">
          <SceneFrame duration={s.duration} fade={CROSSFADE}>
            {node(s.key)}
          </SceneFrame>
        </Sequence>
      ))}
      <Footer date={data.date} />
      <Soundtrack timeline={timeline} sound={sound} />
    </AbsoluteFill>
  );
}
