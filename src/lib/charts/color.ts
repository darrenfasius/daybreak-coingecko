import { tokens } from "../design/tokens";
import type { Period } from "../market/series";

type RGB = [number, number, number];

function hex(h: string): RGB {
  const n = parseInt(h.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const mix = (a: RGB, b: RGB, t: number): RGB => [0, 1, 2].map((i) => Math.round(a[i] + (b[i] - a[i]) * t)) as RGB;
const css = ([r, g, b]: RGB) => `rgb(${r}, ${g}, ${b})`;

/** Neutral tile color, and the deepest red/green at full saturation (dimmed so text stays readable). */
const NEUTRAL = hex(tokens.surface3);
const UP = mix(hex(tokens.up), hex(tokens.bg), 0.35);
const DOWN = mix(hex(tokens.down), hex(tokens.bg), 0.3);

/** % change at which the heatmap color fully saturates, per period. */
export const HEAT_SATURATION: Record<Period, number> = { "1D": 8, "1W": 20, "1M": 40 };

/**
 * Diverging heatmap color for a % change: neutral at 0, deepening toward green or red,
 * saturated at ±`saturation`. Uses a square-root ramp so small moves are still visible.
 */
export function heatColor(pct: number | undefined, saturation: number): string {
  if (pct === undefined || !Number.isFinite(pct)) return css(NEUTRAL);
  const t = Math.sqrt(Math.min(1, Math.abs(pct) / saturation));
  return css(mix(NEUTRAL, pct >= 0 ? UP : DOWN, t));
}
