"use client";

import { motion, useReducedMotion } from "motion/react";
import { useId, useMemo, useState } from "react";
import { areaPath, extent, nearestIndex, pad, project, smoothPath } from "@/lib/charts/geometry";
import { tokens } from "@/lib/design/tokens";
import { useWidth } from "./useWidth";

export interface AreaChartProps {
  series: [number, number][];
  height?: number;
  /** Defaults to green/red by first-vs-last direction. */
  color?: string;
  formatValue: (v: number) => string;
  formatTime: (t: number) => string;
  /** Show the low/high of the visible range at the right edge. */
  showRange?: boolean;
  /** Draw a dashed reference line (e.g. the period's starting value). */
  baseline?: number;
  ariaLabel: string;
}

const INSET = { top: 10, bottom: 6 };

export function AreaChart({ series, height = 180, color, formatValue, formatTime, showRange = true, baseline, ariaLabel }: AreaChartProps) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<number | null>(null);
  const reduce = useReducedMotion();
  const gid = useId().replace(/:/g, "");

  const up = series.length > 1 && series[series.length - 1][1] >= series[0][1];
  const stroke = color ?? (up ? tokens.up : tokens.down);

  const { pts, line, area, yDomain } = useMemo(() => {
    const values = series.map((p) => p[1]);
    if (baseline !== undefined) values.push(baseline);
    const yDomain = pad(extent(values), 0.06);
    const pts = width > 0 ? project(series, width, height, yDomain, INSET) : [];
    const line = smoothPath(pts);
    return { pts, line, area: areaPath(line, pts, height), yDomain };
  }, [series, width, height, baseline]);

  const yOf = (v: number) => INSET.top + (1 - (v - yDomain.min) / (yDomain.max - yDomain.min)) * (height - INSET.top - INSET.bottom);
  const lo = useMemo(() => Math.min(...series.map((p) => p[1])), [series]);
  const hi = useMemo(() => Math.max(...series.map((p) => p[1])), [series]);
  const h = hover !== null ? pts[hover] : null;
  const key = `${series[0]?.[0]}-${series.length}-${width > 0}`;

  return (
    <div ref={ref} className="relative w-full select-none" style={{ height }}>
      {width > 0 && pts.length > 1 && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={ariaLabel}
          className="block overflow-visible"
          onPointerMove={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            setHover(nearestIndex(pts, e.clientX - rect.left));
          }}
          onPointerLeave={() => setHover(null)}
        >
          <defs>
            <linearGradient id={`fill-${gid}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={stroke} stopOpacity={0.22} />
              <stop offset="100%" stopColor={stroke} stopOpacity={0} />
            </linearGradient>
          </defs>
          {baseline !== undefined && (
            <line x1={0} x2={width} y1={yOf(baseline)} y2={yOf(baseline)} stroke={tokens.lineStrong} strokeDasharray="3 4" />
          )}
          <motion.path
            key={`a-${key}`}
            d={area}
            fill={`url(#fill-${gid})`}
            initial={reduce ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.8, delay: 0.25, ease: tokens.easeOut }}
          />
          <motion.path
            key={`l-${key}`}
            d={line}
            fill="none"
            stroke={stroke}
            strokeWidth={1.75}
            strokeLinejoin="round"
            strokeLinecap="round"
            initial={reduce ? false : { pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.1, ease: tokens.easeOut }}
          />
          {h && (
            <g pointerEvents="none">
              <line x1={h[0]} x2={h[0]} y1={0} y2={height} stroke={tokens.lineStrong} />
              <circle cx={h[0]} cy={h[1]} r={4} fill={tokens.bg} stroke={stroke} strokeWidth={2} />
            </g>
          )}
          {!h && (
            <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r={3} fill={stroke}>
              <animate attributeName="r" values="3;5;3" dur="2.4s" repeatCount="indefinite" />
            </circle>
          )}
        </svg>
      )}
      {h && hover !== null && (
        <div
          className="pointer-events-none absolute top-0 z-10 -translate-x-1/2 -translate-y-full whitespace-nowrap rounded-md border border-line-strong bg-surface-3/95 px-2 py-1 text-xs shadow-lg backdrop-blur"
          style={{ left: Math.min(Math.max(h[0], 60), width - 60) }}
        >
          <div className="num text-text">{formatValue(series[hover][1])}</div>
          <div className="text-[10px] text-text-3">{formatTime(series[hover][0])}</div>
        </div>
      )}
      {showRange && !h && series.length > 1 && (
        <div className="pointer-events-none absolute right-0 top-0 flex h-full flex-col justify-between text-right text-[10px] text-text-3">
          <span className="num">H {formatValue(hi)}</span>
          <span className="num">L {formatValue(lo)}</span>
        </div>
      )}
    </div>
  );
}
