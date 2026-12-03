import { useState } from "react";
import { Img, useCurrentFrame } from "remotion";
import { areaPath, extent, gaugeArc, gaugePoint, pad, project, smoothPath } from "@/lib/charts/geometry";
import { tokens } from "@/lib/design/tokens";
import { FONT, MONO, progress, riseStyle, useUnit } from "./motion";

/** Area chart that draws itself left to right from `start`. */
/** `uid` keeps SVG ids unique: two scenes are on screen together during a crossfade. */
export function VideoArea({ uid, series, width, height, start, color }: { uid: string; series: [number, number][]; width: number; height: number; start: number; color?: string }) {
  const frame = useCurrentFrame();
  const p = progress(frame, start, 45);
  if (series.length < 2) return null;
  const up = series[series.length - 1][1] >= series[0][1];
  const stroke = color ?? (up ? tokens.up : tokens.down);
  const pts = project(series, width, height, pad(extent(series.map((s) => s[1])), 0.08), { top: 8, bottom: 8 });
  const line = smoothPath(pts);
  const end = pts[pts.length - 1];
  return (
    <svg width={width} height={height} style={{ overflow: "visible" }}>
      <defs>
        <linearGradient id={`v-area-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={stroke} stopOpacity={0.28} />
          <stop offset="100%" stopColor={stroke} stopOpacity={0} />
        </linearGradient>
        <clipPath id={`v-reveal-${uid}`}>
          <rect x={0} y={-20} width={width * p} height={height + 40} />
        </clipPath>
      </defs>
      <g clipPath={`url(#v-reveal-${uid})`}>
        <path d={areaPath(line, pts, height)} fill={`url(#v-area-${uid})`} />
        <path d={line} fill="none" stroke={stroke} strokeWidth={4} strokeLinejoin="round" strokeLinecap="round" />
      </g>
      <circle cx={end[0]} cy={end[1]} r={9} fill={stroke} opacity={progress(frame, start + 40, 10)} />
    </svg>
  );
}

/** Fear & Greed gauge whose needle sweeps from 0 to the value. */
export function VideoGauge({ value, size, start }: { value: number; size: number; start: number }) {
  const frame = useCurrentFrame();
  const v = value * progress(frame, start, 40);
  const cx = size / 2;
  const cy = size * 0.55;
  const r = size * 0.42;
  const bands = [
    { from: 0, to: 24, color: tokens.down },
    { from: 25, to: 44, color: "#ff9a62" },
    { from: 45, to: 55, color: tokens.text3 },
    { from: 56, to: 75, color: "#8fdc7a" },
    { from: 76, to: 100, color: tokens.up },
  ];
  const color = (bands.find((b) => value <= b.to) ?? bands[4]).color;
  const [tx, ty] = gaugePoint(v, cx, cy, r - size * 0.08);
  return (
    <svg width={size} height={cy + size * 0.04}>
      {bands.map((b) => (
        <path key={b.from} d={gaugeArc(b.from + 0.8, b.to - 0.8, cx, cy, r)} stroke={b.color} strokeOpacity={0.25} strokeWidth={size * 0.045} strokeLinecap="round" fill="none" />
      ))}
      {v > 1 && <path d={gaugeArc(0.8, Math.max(1, v), cx, cy, r)} stroke={color} strokeWidth={size * 0.045} strokeLinecap="round" fill="none" />}
      <line x1={cx} y1={cy} x2={tx} y2={ty} stroke={tokens.text} strokeWidth={size * 0.012} strokeLinecap="round" />
      <circle cx={cx} cy={cy} r={size * 0.022} fill={tokens.text} />
    </svg>
  );
}

export interface VideoRow {
  id: string;
  label: string;
  value: number;
  sub?: string;
}

/**
 * Rows of bars that grow in one after another.
 *  - "diverging": bars grow left (negative) or right (positive) from a centre line
 *  - "share": bars grow from the left, length relative to the largest value
 */
export function BarRows({
  rows,
  start,
  mode,
  format,
  width,
  height,
  highlight,
}: {
  rows: VideoRow[];
  start: number;
  mode: "diverging" | "share";
  format: (v: number) => string;
  width: number;
  /** Space available; rows shrink to fit it. */
  height: number;
  highlight?: string;
}) {
  const frame = useCurrentFrame();
  const { u: base } = useUnit();
  // A row at full size: value line (32u × 1.2) + sub line (20u × 1.2) + gap (22u) ≈ 85u,
  // plus a little slack for the centre-line overhang. Scale everything down to fit.
  const hasSub = rows.some((r) => r.sub);
  const rowUnits = (hasSub ? 85 : 62) + 6;
  const u = base * Math.min(1, height / (rows.length * rowUnits * base));
  const max = Math.max(...rows.map((r) => Math.abs(r.value)), 1e-9);
  const labelW = Math.min(300 * u, width * 0.32);
  const valueW = 210 * u;
  const barW = width - labelW - valueW;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 22 * u, width, fontFamily: FONT }}>
      {rows.map((r, i) => {
        const s = start + i * 5;
        const p = progress(frame, s + 4, 26);
        const len = (Math.abs(r.value) / max) * (mode === "diverging" ? barW / 2 : barW) * p;
        const pos = r.value >= 0;
        const color = mode === "share" ? (r.id === highlight ? tokens.warn : tokens.accent) : pos ? tokens.up : tokens.down;
        return (
          <div key={r.id} style={{ display: "flex", alignItems: "center", ...riseStyle(frame, s, u, { distance: 16 }) }}>
            <span style={{ width: labelW, fontSize: 34 * u, color: tokens.text2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.label}</span>
            <span style={{ position: "relative", width: barW, height: 30 * u }}>
              {mode === "diverging" && <span style={{ position: "absolute", left: barW / 2, top: -6 * u, bottom: -6 * u, width: 2 * u, background: tokens.lineStrong }} />}
              <span
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  borderRadius: 6 * u,
                  background: color,
                  opacity: 0.9,
                  width: Math.max(len, 3 * u),
                  left: mode === "share" ? 0 : pos ? barW / 2 : barW / 2 - Math.max(len, 3 * u),
                }}
              />
            </span>
            <span style={{ width: valueW, textAlign: "right", fontFamily: MONO, fontSize: 32 * u, color: mode === "share" ? tokens.text : pos ? tokens.up : tokens.down }}>
              {format(r.value)}
              {r.sub && <span style={{ display: "block", fontSize: 20 * u, color: tokens.text3 }}>{r.sub}</span>}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/** Signed % pill used next to big numbers. */
export function Pill({ pct, start }: { pct: number; start: number }) {
  const frame = useCurrentFrame();
  const { u } = useUnit();
  const up = pct >= 0;
  return (
    <span
      style={{
        fontFamily: MONO,
        fontSize: 40 * u,
        padding: `${6 * u}px ${16 * u}px`,
        borderRadius: 12 * u,
        background: up ? tokens.upSoft : tokens.downSoft,
        color: up ? tokens.up : tokens.down,
        ...riseStyle(frame, start, u, { distance: 12 }),
      }}
    >
      {up ? "▲" : "▼"} {Math.abs(pct).toFixed(1)}%
    </span>
  );
}

/**
 * Coin logo for the video. `src` must be same-origin (see lib/images.ts proxiedImage)
 * so the browser renderer can draw it. A lettered disc sits underneath, so a missing or
 * failed image still shows the ticker.
 */
export function VideoCoinLogo({ src, symbol, size }: { src: string | null; symbol: string; size: number }) {
  const [failed, setFailed] = useState(false);
  return (
    <span style={{ position: "relative", width: size, height: size, flexShrink: 0, display: "inline-block" }}>
      <span
        style={{
          position: "absolute",
          inset: 0,
          borderRadius: "50%",
          background: tokens.surface3,
          color: tokens.text2,
          fontFamily: FONT,
          fontWeight: 600,
          fontSize: size * 0.36,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
        }}
      >
        {symbol.slice(0, 2).toUpperCase()}
      </span>
      {src && !failed && <Img src={src} onError={() => setFailed(true)} style={{ position: "absolute", inset: 0, width: size, height: size, borderRadius: "50%", objectFit: "cover" }} />}
    </span>
  );
}

export interface VideoCoinRow {
  id: string;
  label: string;
  sub?: string;
  image: string | null;
  /** Right-hand value text and its colour. */
  value: string;
  tone: "up" | "down" | "neutral";
  note?: string;
}

/** List of coins with logo, ticker, name and a coloured value; rows rise in one by one and shrink to fit. */
export function CoinRows({ rows, start, width, height }: { rows: VideoCoinRow[]; start: number; width: number; height: number }) {
  const frame = useCurrentFrame();
  const { u: base } = useUnit();
  // Logo row ≈ 64u + gap 26u; a second line on the right (note) needs more.
  const rowUnits = rows.some((r) => r.note) ? 124 : 104;
  const u = base * Math.min(1, height / (rows.length * rowUnits * base));
  const color = { up: tokens.up, down: tokens.down, neutral: tokens.text2 };
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 26 * u, width, fontFamily: FONT }}>
      {rows.map((r, i) => (
        <div key={r.id} style={{ display: "flex", alignItems: "center", gap: 24 * u, ...riseStyle(frame, start + i * 6, u, { distance: 16 }) }}>
          <VideoCoinLogo src={r.image} symbol={r.label} size={64 * u} />
          <span style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column" }}>
            <span style={{ fontSize: 40 * u, lineHeight: 1.1, fontWeight: 500, color: tokens.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.label}</span>
            {r.sub && <span style={{ fontSize: 24 * u, color: tokens.text3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.sub}</span>}
          </span>
          <span style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
            <span style={{ fontFamily: MONO, fontSize: 38 * u, color: color[r.tone] }}>{r.value}</span>
            {r.note && <span style={{ fontSize: 22 * u, color: tokens.text3 }}>{r.note}</span>}
          </span>
        </div>
      ))}
    </div>
  );
}

export interface VideoNetRow {
  id: string;
  label: string;
  image: string | null;
  net: number;
  sub?: string;
}

export function NetRows({ rows, start, width, height, format }: { rows: VideoNetRow[]; start: number; width: number; height: number; format: (v: number) => string }) {
  const frame = useCurrentFrame();
  const { u: base } = useUnit();
  const u = base * Math.min(1, height / (rows.length * 96 * base));
  const max = Math.max(...rows.map((r) => Math.abs(r.net)), 1e-9);
  const labelW = Math.min(250 * u, width * 0.3);
  const valueW = 190 * u;
  const barW = width - labelW - valueW;
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 24 * u, width, fontFamily: FONT }}>
      {rows.map((r, i) => {
        const s = start + i * 5;
        const len = (Math.abs(r.net) / max) * (barW / 2 - 8 * u) * progress(frame, s + 4, 26);
        const up = r.net >= 0;
        return (
          <div key={r.id} style={{ display: "flex", alignItems: "center", ...riseStyle(frame, s, u, { distance: 16 }) }}>
            <span style={{ width: labelW, display: "flex", alignItems: "center", gap: 16 * u, minWidth: 0 }}>
              <VideoCoinLogo src={r.image} symbol={r.label} size={48 * u} />
              <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
                <span style={{ fontSize: 32 * u, fontWeight: 500, color: tokens.text, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.label}</span>
                {r.sub && <span style={{ fontSize: 20 * u, color: tokens.text3, whiteSpace: "nowrap" }}>{r.sub}</span>}
              </span>
            </span>
            <span style={{ position: "relative", width: barW, height: 26 * u }}>
              <span style={{ position: "absolute", left: barW / 2, top: -6 * u, bottom: -6 * u, width: 2 * u, background: tokens.lineStrong }} />
              <span
                style={{
                  position: "absolute",
                  top: 0,
                  bottom: 0,
                  borderRadius: 6 * u,
                  background: up ? tokens.up : tokens.down,
                  width: Math.max(len, 3 * u),
                  left: up ? barW / 2 : barW / 2 - Math.max(len, 3 * u),
                }}
              />
            </span>
            <span style={{ width: valueW, textAlign: "right", fontFamily: MONO, fontSize: 30 * u, color: up ? tokens.up : tokens.down }}>{format(r.net)}</span>
          </div>
        );
      })}
    </div>
  );
}
