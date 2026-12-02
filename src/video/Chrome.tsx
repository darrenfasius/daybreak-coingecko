import { AbsoluteFill, interpolate, useCurrentFrame } from "remotion";
import { tokens } from "@/lib/design/tokens";
import { FONT, useUnit } from "./motion";

/** Dark canvas with the Daybreak first-light glow drifting slowly, and a fading grid. */
export function Background() {
  const frame = useCurrentFrame();
  const { u, width, height } = useUnit();
  const drift = interpolate(frame, [0, 900], [0, 6], { extrapolateRight: "extend" });
  return (
    <AbsoluteFill style={{ background: tokens.bg }}>
      <AbsoluteFill
        style={{
          background: `radial-gradient(${width * 0.7}px ${height * 0.6}px at ${8 + drift}% -5%, rgba(255,150,80,0.20), transparent 70%),
             radial-gradient(${width * 0.5}px ${height * 0.5}px at ${92 - drift}% 8%, rgba(77,163,255,0.12), transparent 70%)`,
        }}
      />
      <AbsoluteFill
        style={{
          backgroundImage: `linear-gradient(to right, rgba(255,255,255,0.03) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,0.03) 1px, transparent 1px)`,
          backgroundSize: `${64 * u}px ${64 * u}px`,
          maskImage: "linear-gradient(to bottom, black, transparent 80%)",
          WebkitMaskImage: "linear-gradient(to bottom, black, transparent 80%)",
        }}
      />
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
