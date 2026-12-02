/**
 * Design tokens as JS values, for places CSS variables can't reach
 * (Remotion video frames, canvas, OG images). Must match src/app/globals.css.
 */
export const tokens = {
  ink: "#14213d",
  ink2: "#3d4b63",
  ink3: "#6b7a92",
  paper: "#f3f7fb",
  card: "#ffffff",
  sky: "#9ed8ff",
  skySoft: "#e3f4ff",
  mint: "#8eeac6",
  mintSoft: "#defaee",
  rose: "#ffa8c2",
  roseSoft: "#ffe6ee",
  sun: "#ffe27a",
  sunSoft: "#fff5cc",
  /** Brand color: sky blue. */
  brand: "#9ed8ff",
  line: 3,
  radiusLg: 22,
  radiusMd: 14,
  shadow: 4,
} as const;

export type Tokens = typeof tokens;
