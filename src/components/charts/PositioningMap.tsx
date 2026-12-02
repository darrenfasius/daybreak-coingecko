"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { linearScale } from "@/lib/charts/geometry";
import { tokens } from "@/lib/design/tokens";
import { formatPct, formatUsd } from "@/lib/format";
import { useWidth } from "./useWidth";

export interface PositionPoint {
  id: string;
  label: string;
  priceChangePct: number;
  oiChangePct: number;
  openInterest: number;
}

/**
 * Futures positioning map. x = 24h price change, y = 24h open interest change.
 * Each quadrant is a known pattern (see lib/market/leverage.ts), so where a coin
 * sits says what leveraged traders are doing with it. The ring is the whole market.
 */
export function PositioningMap({ points, market, height = 260 }: { points: PositionPoint[]; market: { priceChangePct: number; oiChangePct: number }; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<PositionPoint | null>(null);
  const reduce = useReducedMotion();
  const valid = points.filter((p) => Number.isFinite(p.priceChangePct) && Number.isFinite(p.oiChangePct));

  // Symmetric axes around 0 so the quadrants are honest; padded to fit the largest move.
  const xMax = Math.max(2, ...valid.map((p) => Math.abs(p.priceChangePct)), Math.abs(market.priceChangePct)) * 1.18;
  const yMax = Math.max(3, ...valid.map((p) => Math.abs(p.oiChangePct)), Math.abs(market.oiChangePct)) * 1.18;
  const x = linearScale({ min: -xMax, max: xMax }, [0, width]);
  const y = linearScale({ min: -yMax, max: yMax }, [height, 0]);
  const maxOi = Math.max(...valid.map((p) => p.openInterest), 1);
  const r = (oi: number) => 4 + Math.sqrt(oi / maxOi) * 12;

  const Q = [
    { label: "New longs", sub: "price ↑ · OI ↑", x: width - 8, y: 16, anchor: "end" as const, color: tokens.up },
    { label: "New shorts", sub: "price ↓ · OI ↑", x: 8, y: 16, anchor: "start" as const, color: tokens.down },
    { label: "Longs flushed", sub: "price ↓ · OI ↓", x: 8, y: height - 20, anchor: "start" as const, color: tokens.down },
    { label: "Shorts closing", sub: "price ↑ · OI ↓", x: width - 8, y: height - 20, anchor: "end" as const, color: tokens.up },
  ];

  return (
    <div ref={ref} className="relative w-full select-none" style={{ height }} onPointerLeave={() => setHover(null)}>
      {width > 0 && (
        <svg width={width} height={height} role="img" aria-label="Futures positioning map: price change against open interest change, last 24 hours">
          <rect x={x(0)} y={0} width={width - x(0)} height={y(0)} fill={tokens.up} fillOpacity={0.035} />
          <rect x={0} y={y(0)} width={x(0)} height={height - y(0)} fill={tokens.down} fillOpacity={0.05} />
          <line x1={x(0)} x2={x(0)} y1={0} y2={height} stroke={tokens.lineStrong} />
          <line x1={0} x2={width} y1={y(0)} y2={y(0)} stroke={tokens.lineStrong} />
          {Q.map((q) => (
            <text key={q.label} x={q.x} y={q.y} textAnchor={q.anchor} fontSize={11} fill={q.color} fillOpacity={0.85}>
              {q.label}
              <tspan x={q.x} dy={13} fontSize={9.5} fill={tokens.text3}>
                {q.sub}
              </tspan>
            </text>
          ))}
          <text x={width - 4} y={y(0) - 5} textAnchor="end" fontSize={9.5} fill={tokens.text3}>
            price →
          </text>
          <text x={x(0) + 5} y={10} fontSize={9.5} fill={tokens.text3}>
            open interest ↑
          </text>
          {valid.map((p, i) => (
            <motion.g
              key={p.id}
              onPointerEnter={() => setHover(p)}
              initial={reduce ? false : { opacity: 0, scale: 0.4 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.5, delay: reduce ? 0 : 0.1 + i * 0.05, ease: tokens.easeOut }}
              style={{ transformOrigin: `${x(p.priceChangePct)}px ${y(p.oiChangePct)}px` }}
            >
              <circle
                cx={x(p.priceChangePct)}
                cy={y(p.oiChangePct)}
                r={r(p.openInterest)}
                fill={tokens.text}
                fillOpacity={hover?.id === p.id ? 0.35 : 0.14}
                stroke={tokens.text}
                strokeOpacity={0.6}
              />
              <text x={x(p.priceChangePct)} y={y(p.oiChangePct) - r(p.openInterest) - 4} textAnchor="middle" fontSize={10} fill={tokens.text2}>
                {p.label}
              </text>
            </motion.g>
          ))}
          <circle cx={x(market.priceChangePct)} cy={y(market.oiChangePct)} r={7} fill="none" stroke={tokens.accent} strokeWidth={2}>
            {!reduce && <animate attributeName="r" values="7;10;7" dur="2.4s" repeatCount="indefinite" />}
          </circle>
          <text x={x(market.priceChangePct) + 12} y={y(market.oiChangePct) + 4} fontSize={10} fill={tokens.accent}>
            Market
          </text>
        </svg>
      )}
      {hover && (
        <div
          className="pointer-events-none absolute z-10 rounded-md border border-line-strong bg-surface-3/95 px-2.5 py-2 text-xs shadow-lg backdrop-blur"
          style={{ left: Math.min(x(hover.priceChangePct) + 14, width - 150), top: Math.max(0, y(hover.oiChangePct) - 30) }}
        >
          <p className="font-medium text-text">{hover.label}</p>
          <p className="num text-text-2">Price {formatPct(hover.priceChangePct)}</p>
          <p className="num text-text-2">Open interest {formatPct(hover.oiChangePct)}</p>
          <p className="num text-text-3">{formatUsd(hover.openInterest)} open</p>
        </div>
      )}
    </div>
  );
}
