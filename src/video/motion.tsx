import type { CSSProperties, ReactNode } from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { tokens } from "@/lib/design/tokens";

/**
 * Motion vocabulary for the briefing video. Everything is a pure function of the frame,
 * so the Player preview and the rendered MP4 are frame-identical.
 *
 * Feel: calm and precise. Fast-out, soft-landing easing (same curve as the site),
 * small travel distances, a touch of blur on entry, generous holds.
 */
export const EASE = Easing.bezier(...tokens.easeOut);
export const FONT = "var(--font-geist), ui-sans-serif, system-ui, sans-serif";
export const MONO = "var(--font-geist-mono), ui-monospace, monospace";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

/** 0→1 progress between `start` and `start + duration` frames, eased. */
export function progress(frame: number, start: number, duration: number, easing = EASE): number {
  return interpolate(frame, [start, start + duration], [0, 1], { ...clamp, easing });
}

/**
 * Layout unit: 1u = 1px at 1080 on the short side. Every size in the video is in u,
 * so 16:9, 9:16 and 1:1 share one design.
 */
export function useUnit() {
  const { width, height } = useVideoConfig();
  const u = Math.min(width, height) / 1080;
  const landscape = width > height * 1.2;
  const portrait = height > width * 1.2;
  return { u, width, height, landscape, portrait, square: !landscape && !portrait };
}

/** Style for an element that rises into place out of a soft blur. */
export function riseStyle(frame: number, start: number, u: number, opts: { duration?: number; distance?: number } = {}): CSSProperties {
  const p = progress(frame, start, opts.duration ?? 22);
  return {
    opacity: p,
    transform: `translateY(${(1 - p) * (opts.distance ?? 28) * u}px)`,
    filter: `blur(${(1 - p) * 10}px)`,
  };
}

/** Rises a line of text in word by word (2 frames apart). */
export function Words({ text, start, style }: { text: string; start: number; style?: CSSProperties }) {
  const frame = useCurrentFrame();
  const { u } = useUnit();
  return (
    <span style={{ display: "inline", ...style }}>
      {text.split(" ").map((w, i) => (
        <span key={i} style={{ display: "inline-block", whiteSpace: "pre", ...riseStyle(frame, start + i * 2, u, { distance: 18 }) }}>
          {w}
          {i < text.split(" ").length - 1 ? " " : ""}
        </span>
      ))}
    </span>
  );
}

/** Fades a whole scene in and out over the crossfade window, with a slow push-in. */
export function SceneFrame({ duration, fade, children }: { duration: number; fade: number; children: ReactNode }) {
  const frame = useCurrentFrame();
  const opacity = Math.min(progress(frame, 0, fade, Easing.linear), 1 - progress(frame, duration - fade, fade, Easing.linear));
  const scale = interpolate(frame, [0, duration], [1.015, 1], clamp);
  return <div style={{ position: "absolute", inset: 0, opacity, transform: `scale(${scale})` }}>{children}</div>;
}
