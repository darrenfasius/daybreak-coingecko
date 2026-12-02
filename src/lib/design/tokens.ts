/**
 * Daybreak design tokens as JS values, for places CSS variables can't reach
 * (Remotion video frames, SVG chart math, OG images). Must match src/app/globals.css.
 *
 * Direction: a modern market terminal. Graphite surfaces, hairline rules,
 * one blue UI accent, warm amber reserved for the brand mark, green/red strictly for up/down.
 */
export const tokens = {
  bg: "#07080a",
  surface: "#0e1013",
  surface2: "#14171c",
  surface3: "#1b1f26",
  line: "#1f242b",
  lineStrong: "#2b313a",
  text: "#eef1f5",
  text2: "#a4adba",
  text3: "#6c7685",
  accent: "#4da3ff",
  accentSoft: "rgba(77, 163, 255, 0.14)",
  up: "#2fd58b",
  upSoft: "rgba(47, 213, 139, 0.14)",
  down: "#ff5d62",
  downSoft: "rgba(255, 93, 98, 0.14)",
  warn: "#f5b544",
  warnSoft: "rgba(245, 181, 68, 0.14)",
  /** Categorical series colors for multi-line charts (accent first). */
  series: ["#4da3ff", "#f5b544", "#b48cff", "#2fd5c8", "#ff8a5c", "#9aa5b4"],
  radius: { sm: 8, md: 12, lg: 16 },
  /** Shared motion curve: fast start, soft landing (same as CSS --ease-out). */
  easeOut: [0.16, 1, 0.3, 1] as [number, number, number, number],
} as const;

export type Tokens = typeof tokens;

/** Color for a signed change. Values within ±`flat` read as neutral. */
export function changeColor(pct: number, flat = 0.05): string {
  if (!Number.isFinite(pct) || Math.abs(pct) < flat) return tokens.text2;
  return pct > 0 ? tokens.up : tokens.down;
}
