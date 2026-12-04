import { useId, type CSSProperties, type ReactNode } from "react";
import { Easing, interpolate, useCurrentFrame, useVideoConfig } from "remotion";
import { tokens } from "@/lib/design/tokens";

export const EASE = Easing.bezier(...tokens.easeOut);
export const FONT = "var(--font-geist), ui-sans-serif, system-ui, sans-serif";
export const MONO = "var(--font-geist-mono), ui-monospace, monospace";

const clamp = { extrapolateLeft: "clamp", extrapolateRight: "clamp" } as const;

export function useSvgId(prefix: string): string {
  return `${prefix}-${useId().replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

export function progress(frame: number, start: number, duration: number, easing = EASE): number {
  return interpolate(frame, [start, start + duration], [0, 1], { ...clamp, easing });
}

export function useUnit() {
  const { width, height } = useVideoConfig();
  const u = Math.min(width, height) / 1080;
  const landscape = width > height * 1.2;
  const portrait = height > width * 1.2;
  return { u, width, height, landscape, portrait, square: !landscape && !portrait };
}

export function riseStyle(frame: number, start: number, u: number, opts: { duration?: number; distance?: number } = {}): CSSProperties {
  const p = progress(frame, start, opts.duration ?? 22);
  return {
    opacity: p,
    transform: `translateY(${(1 - p) * (opts.distance ?? 28) * u}px)`,
  };
}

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

export function SceneFrame({ duration, fade, children }: { duration: number; fade: number; children: ReactNode }) {
  const frame = useCurrentFrame();
  const opacity = Math.min(progress(frame, 0, fade, Easing.linear), 1 - progress(frame, duration - fade, fade, Easing.linear));
  const scale = interpolate(frame, [0, duration], [1.015, 1], clamp);
  return <div style={{ position: "absolute", inset: 0, opacity, transform: `scale(${scale})`, willChange: "transform, opacity" }}>{children}</div>;
}
