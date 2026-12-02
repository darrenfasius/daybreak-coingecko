import type { ReactNode } from "react";
import { AbsoluteFill, Sequence } from "remotion";
import { Background, Footer } from "./Chrome";
import { SceneFrame } from "./motion";
import {
  BitcoinScene,
  FlowsScene,
  IntroScene,
  LeverageScene,
  MarketScene,
  MindshareScene,
  MoversScene,
  OutroScene,
  SentimentScene,
  TradfiScene,
} from "./scenes";
import { CROSSFADE, INTRO_FRAMES, OUTRO_FRAMES, playableTopics, SCENE_FRAMES, type BriefingProps, type Topic } from "./schema";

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
  }
}

/**
 * The daily briefing: intro → one scene per chosen topic → outro, each crossfading
 * into the next. Total length matches briefingDuration() in schema.ts.
 */
export function Briefing({ data, topics }: BriefingProps) {
  const scenes: { key: string; len: number; node: ReactNode }[] = [
    { key: "intro", len: INTRO_FRAMES, node: <IntroScene data={data} /> },
    ...playableTopics(data, topics).map((t) => ({ key: t, len: SCENE_FRAMES, node: topicScene(t, data) })),
    { key: "outro", len: OUTRO_FRAMES, node: <OutroScene data={data} /> },
  ];
  let from = 0;
  const placed = scenes.map((s) => {
    const at = from;
    from += s.len - CROSSFADE;
    return { ...s, at };
  });
  return (
    <AbsoluteFill>
      <Background />
      {placed.map((s) => (
        <Sequence key={s.key} from={s.at} durationInFrames={s.len} layout="none">
          <SceneFrame duration={s.len} fade={CROSSFADE}>
            {s.node}
          </SceneFrame>
        </Sequence>
      ))}
      <Footer date={data.date} />
    </AbsoluteFill>
  );
}
