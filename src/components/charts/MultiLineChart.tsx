"use client";

import { motion, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";
import { extent, linearScale, nearestIndex, pad, smoothPath, spreadLabels, type XY } from "@/lib/charts/geometry";
import { tokens } from "@/lib/design/tokens";
import { useWidth } from "./useWidth";

export interface Line {
  id: string;
  label: string;
  color: string;
  /** Performance indexed to 100 at the start. */
  series: [number, number][];
  emphasis?: boolean;
}

/**
 * Several performance lines on one shared scale, all starting at 100, so
 * "which did better since X" is read straight off the chart.
 */
export function MultiLineChart({
  lines,
  height = 240,
  formatTime,
  ariaLabel,
}: {
  lines: Line[];
  height?: number;
  formatTime: (t: number) => string;
  ariaLabel: string;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hoverX, setHoverX] = useState<number | null>(null);
  const [focus, setFocus] = useState<string | null>(null);
  const reduce = useReducedMotion();

  const geo = useMemo(() => {
    const all = lines.flatMap((l) => l.series);
    if (width <= 0 || all.length === 0) return null;
    const tMin = Math.min(...all.map((p) => p[0]));
    const tMax = Math.max(...all.map((p) => p[0]));
    const yDomain = pad(extent([...all.map((p) => p[1]), 100]), 0.08);
    const x = linearScale({ min: tMin, max: tMax }, [0, width - 56]);
    const y = linearScale(yDomain, [height - 8, 8]);
    const projected = lines.map((l) => ({ ...l, pts: l.series.map(([t, v]) => [x(t), y(v)] as XY) }));
    // End labels are spread apart so close finishes stay readable; a leader line links each to its line.
    const labelY = spreadLabels(
      projected.map((l) => l.pts[l.pts.length - 1]?.[1] ?? 0),
      13,
      6,
      height - 6,
    );
    return { x, y, projected, labelY };
  }, [lines, width, height]);

  const hover = useMemo(() => {
    if (!geo || hoverX === null) return null;
    const ref0 = geo.projected.reduce((a, b) => (b.pts.length > a.pts.length ? b : a));
    const i = nearestIndex(ref0.pts, hoverX);
    const t = ref0.series[i]?.[0];
    if (t === undefined) return null;
    const values = geo.projected
      .map((l) => {
        const j = nearestIndex(
          l.series.map(([tt]) => [tt, 0] as XY),
          t,
        );
        return { id: l.id, label: l.label, color: l.color, v: l.series[j]?.[1] };
      })
      .filter((v) => v.v !== undefined)
      .sort((a, b) => b.v! - a.v!);
    return { x: geo.x(t), t, values };
  }, [geo, hoverX]);

  return (
    <div className="w-full">
    <div ref={ref} className="relative w-full select-none" style={{ height }}>
      {geo && (
        <svg
          width={width}
          height={height}
          role="img"
          aria-label={ariaLabel}
          className="block overflow-visible"
          onPointerMove={(e) => setHoverX(e.clientX - e.currentTarget.getBoundingClientRect().left)}
          onPointerLeave={() => setHoverX(null)}
        >
          <line x1={0} x2={width - 56} y1={geo.y(100)} y2={geo.y(100)} stroke={tokens.lineStrong} strokeDasharray="3 4" />
          {geo.projected.map((l, i) => {
            const dim = focus !== null && focus !== l.id;
            const end = l.pts[l.pts.length - 1];
            const lastV = l.series[l.series.length - 1]?.[1];
            return (
              <g key={`${l.id}-${l.series[0]?.[0]}`} opacity={dim ? 0.18 : 1} style={{ transition: "opacity 200ms" }}>
                <motion.path
                  d={smoothPath(l.pts)}
                  fill="none"
                  stroke={l.color}
                  strokeWidth={l.emphasis ? 2.25 : 1.25}
                  strokeOpacity={l.emphasis || focus === l.id ? 1 : 0.55}
                  strokeLinejoin="round"
                  initial={reduce ? false : { pathLength: 0 }}
                  animate={{ pathLength: 1 }}
                  transition={{ duration: 1.2, delay: i * 0.06, ease: tokens.easeOut }}
                />
                {end && lastV !== undefined && (
                  <line x1={end[0] + 2} y1={end[1]} x2={end[0] + 8} y2={geo.labelY[i]} stroke={l.color} strokeOpacity={0.5} />
                )}
                {end && lastV !== undefined && (
                  <motion.text
                    x={end[0] + 10}
                    y={geo.labelY[i] + 4}
                    fontSize={11}
                    fill={l.color}
                    className="num"
                    initial={reduce ? false : { opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: 1 + i * 0.06 }}
                  >
                    {lastV >= 100 ? "+" : ""}
                    {(lastV - 100).toFixed(1)}%
                  </motion.text>
                )}
              </g>
            );
          })}
          {hover && <line x1={hover.x} x2={hover.x} y1={0} y2={height} stroke={tokens.lineStrong} pointerEvents="none" />}
        </svg>
      )}
      {hover && (
        <div
          className="pointer-events-none absolute top-0 z-10 min-w-36 rounded-md border border-line-strong bg-surface-3/95 px-2.5 py-2 text-xs shadow-lg backdrop-blur"
          style={{ left: Math.min(hover.x + 12, Math.max(0, width - 170)) }}
        >
          <div className="mb-1 text-[10px] text-text-3">{formatTime(hover.t)}</div>
          {hover.values.map((v) => (
            <div key={v.id} className="flex items-center justify-between gap-4">
              <span className="flex items-center gap-1.5 text-text-2">
                <span className="size-1.5 rounded-full" style={{ background: v.color }} />
                {v.label}
              </span>
              <span className="num text-text">
                {v.v! >= 100 ? "+" : ""}
                {(v.v! - 100).toFixed(1)}%
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
    <Legend lines={lines} focus={focus} setFocus={setFocus} />
    </div>
  );
}

function Legend({ lines, focus, setFocus }: { lines: Line[]; focus: string | null; setFocus: (id: string | null) => void }) {
  return (
    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs">
      {lines.map((l) => (
        <button
          key={l.id}
          type="button"
          onMouseEnter={() => setFocus(l.id)}
          onMouseLeave={() => setFocus(null)}
          onFocus={() => setFocus(l.id)}
          onBlur={() => setFocus(null)}
          className={`flex items-center gap-1.5 transition-colors ${focus === null || focus === l.id ? "text-text-2" : "text-text-3"}`}
        >
          <span className="h-0.5 w-3 rounded-full" style={{ background: l.color }} />
          {l.label}
        </button>
      ))}
    </div>
  );
}
