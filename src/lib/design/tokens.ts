/**
 * Design tokens as JS values, for places CSS variables can't reach
 * (Remotion video frames, canvas, OG images). Must match src/app/globals.css.
 */
export const tokens = {
  ink: "#1b2140",
  ink2: "#4a5078",
  ink3: "#7c82a8",
  paper: "#fbfaff",
  card: "#ffffff",
  lavender: "#c9bfff",
  lavenderSoft: "#ece8ff",
  sky: "#9ed8ff",
  skySoft: "#e3f4ff",
  mint: "#8eeac6",
  mintSoft: "#defaee",
  rose: "#ffa8c2",
  roseSoft: "#ffe6ee",
  sun: "#ffe27a",
  line: 3,
  radiusLg: 22,
  radiusMd: 14,
  shadow: 4,
} as const;

export type Tokens = typeof tokens;
