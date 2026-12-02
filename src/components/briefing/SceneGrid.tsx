"use client";

import { Thumbnail } from "@remotion/player";
import { Briefing } from "@/video/Briefing";
import { briefingDuration, FORMATS, FPS, sceneTimeline, TOPICS, type BriefingData, type Format } from "@/video/schema";

/**
 * QA view: one fully-animated frame from every scene, in the chosen format, side by side.
 * Used to check layouts across 16:9, 9:16 and 1:1 without scrubbing the player.
 */
export function SceneGrid({ data, format }: { data: BriefingData; format: Format }) {
  const topics = [...TOPICS];
  const { width, height } = FORMATS[format];
  const duration = briefingDuration(data, topics);
  return (
    <div className="grid gap-4" style={{ gridTemplateColumns: `repeat(auto-fill, minmax(${format === "portrait" ? 200 : 320}px, 1fr))` }}>
      {sceneTimeline(data, topics).map((s) => {
        // A frame after the entrance animations finish but before the fade-out.
        const frame = s.from + Math.min(s.duration - 20, 100);
        return (
          <figure key={s.key} className="space-y-1">
            <Thumbnail
              component={Briefing}
              inputProps={{ data, topics, format }}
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
