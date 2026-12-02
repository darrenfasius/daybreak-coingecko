import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { tokens } from "@/lib/design/tokens";
import { FONT, useUnit } from "./motion";

/**
 * Dark canvas with the Daybreak first-light glow drifting slowly, and a grid fading out
 * downward. Drawn as plain SVG (radial gradients, lines, a gradient overlay) rather than
 * CSS gradients and masks, because the in-browser MP4 renderer only draws the former.
 */
export function Background() {
  const frame = useCurrentFrame();
  const { u, width, height } = useUnit();
  const drift = interpolate(frame, [0, 900], [0, 0.06], { extrapolateRight: "extend" });
  const step = 64 * u;
  const cols = Math.ceil(width / step);
  const rows = Math.ceil(height / step);
  return (
    <AbsoluteFill style={{ background: tokens.bg }}>
      <svg width={width} height={height} style={{ position: "absolute", inset: 0 }}>
        <defs>
          <radialGradient id="bg-warm" cx={0.08 + drift} cy={-0.05} r={0.75} gradientTransform={`scale(1 ${width / height})`}>
            <stop offset="0%" stopColor="rgb(255,150,80)" stopOpacity={0.22} />
            <stop offset="70%" stopColor="rgb(255,150,80)" stopOpacity={0} />
          </radialGradient>
          <radialGradient id="bg-cool" cx={0.92 - drift} cy={0.08} r={0.55} gradientTransform={`scale(1 ${width / height})`}>
            <stop offset="0%" stopColor="rgb(77,163,255)" stopOpacity={0.13} />
            <stop offset="70%" stopColor="rgb(77,163,255)" stopOpacity={0} />
          </radialGradient>
          <linearGradient id="bg-fade" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={tokens.bg} stopOpacity={0} />
            <stop offset="80%" stopColor={tokens.bg} stopOpacity={1} />
          </linearGradient>
        </defs>
        <g stroke="rgba(255,255,255,0.035)" strokeWidth={1}>
          {Array.from({ length: cols + 1 }, (_, i) => (
            <line key={`c${i}`} x1={i * step} x2={i * step} y1={0} y2={height} />
          ))}
          {Array.from({ length: rows + 1 }, (_, i) => (
            <line key={`r${i}`} x1={0} x2={width} y1={i * step} y2={i * step} />
          ))}
        </g>
        <rect width={width} height={height} fill="url(#bg-fade)" />
        <rect width={width} height={height} fill="url(#bg-warm)" />
        <rect width={width} height={height} fill="url(#bg-cool)" />
      </svg>
    </AbsoluteFill>
  );
}

/** The sunrise mark, drawn for video (no CSS variables, explicit colors). */
export function SunMark({ size, rise = 1, rays = 1 }: { size: number; rise?: number; rays?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24">
      <defs>
        <linearGradient id="v-sun" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffd27a" />
          <stop offset="100%" stopColor="#ff8a4c" />
        </linearGradient>
        <clipPath id="v-horizon">
          <rect x="0" y="0" width="24" height="16.5" />
        </clipPath>
      </defs>
      <g clipPath="url(#v-horizon)">
        <path d="M5 16.5a7 7 0 0 1 14 0z" fill="url(#v-sun)" transform={`translate(0 ${(1 - rise) * 8})`} />
      </g>
      <path d="M2 16.5h20" stroke={tokens.text} strokeWidth="1.6" strokeLinecap="round" />
      <path d="M7.5 19.75h9" stroke={tokens.text3} strokeWidth="1.6" strokeLinecap="round" opacity={rise} />
      <path d="M12 4.25v1.75M5.9 6.9l1.2 1.2M18.1 6.9l-1.2 1.2" stroke="#ffb35c" strokeWidth="1.6" strokeLinecap="round" opacity={rays} />
    </svg>
  );
}

/** Persistent footer: brand, date, and the CoinGecko attribution required on every frame of data. */
export function Footer({ date }: { date: string }) {
  const { u } = useUnit();
  return (
    <div
      style={{
        position: "absolute",
        left: 72 * u,
        right: 72 * u,
        bottom: 48 * u,
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        fontFamily: FONT,
        fontSize: 22 * u,
        color: tokens.text3,
      }}
    >
      <span style={{ display: "flex", alignItems: "center", gap: 12 * u, color: tokens.text2 }}>
        <SunMark size={34 * u} />
        <span style={{ fontWeight: 600, letterSpacing: "-0.02em", color: tokens.text }}>Daybreak</span>
        <span>· {date}</span>
      </span>
      <span>Data: CoinGecko API</span>
    </div>
  );
}
