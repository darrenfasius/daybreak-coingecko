"use client";

import { Thumbnail } from "@remotion/player";
import type { ComponentType } from "react";
import { Briefing } from "@/video/Briefing";
import { CoinBriefing } from "@/video/CoinBriefing";
import { COIN_TOPICS, coinVideoDuration, coinVideoTimeline, type CoinVideoData } from "@/video/coin-schema";
import { briefingDuration, FORMATS, FPS, sceneTimeline, TOPICS, type BriefingData, type Format, type TimelineEntry } from "@/video/schema";

/**
 * QA view: one fully-animated frame from every scene, in the chosen format, side by side.
 * Used to check layouts across 16:9, 9:16 and 1:1 without scrubbing the player.
 */
function Grid<P extends Record<string, unknown>>({ component, props, timeline, duration, format }: { component: ComponentType<P>; props: P; timeline: TimelineEntry<string>[]; duration: number; format: Format }) {
  const { width, height } = FORMATS[format];
  return (
    <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${format === "portrait" ? 200 : 320}px, 1fr))` }}>
      {timeline.map((s) => {
        // A frame after the entrance animations finish but before the fade-out.
        const frame = s.from + Math.min(s.duration - 20, 100);
        return (
          <figure key={s.key} className="space-y-1">
            <Thumbnail
              component={component}
              inputProps={props}
              durationInFrames={duration}
              fps={FPS}
              compositionWidth={width}
              compositionHeight={height}
              frameToDisplay={frame}
              style={{ width: "100%", aspectRatio: `${width} / ${height}`, border: "1px solid var(--line)", borderRadius: 8 }}
            />
            <figcaption className="text-xs text-text-3">
              {s.key} · frame {frame}
            </figcaption>
          </figure>
        );
      })}
    </div>
  );
}

const SILENT = { music: false, effects: false };

export function SceneGrid({ data, format }: { data: BriefingData; format: Format }) {
  const topics = [...TOPICS];
  return <Grid component={Briefing} props={{ data, topics, format, sound: SILENT }} timeline={sceneTimeline(data, topics)} duration={briefingDuration(data, topics)} format={format} />;
}

export function CoinSceneGrid({ data, format }: { data: CoinVideoData; format: Format }) {
  const topics = [...COIN_TOPICS];
  return <Grid component={CoinBriefing} props={{ data, topics, format, sound: SILENT }} timeline={coinVideoTimeline(data, topics)} duration={coinVideoDuration(data, topics)} format={format} />;
}
