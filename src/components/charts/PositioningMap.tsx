"use client";

import { motion, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";
import { linearScale } from "@/lib/charts/geometry";
import { placeLabels, quadrantDomain } from "@/lib/charts/labels";
import type { Rect } from "@/lib/charts/treemap";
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

const CAPTION = 10;
const PAD = 8;

/**
 * Futures positioning map. x = 24h price change, y = 24h open interest change.
 * Each quadrant is a known pattern (see lib/market/leverage.ts). Axes are fitted to the
 * data (always including 0) so points use the whole chart; labels are placed to avoid
 * every dot, every other label and the quadrant captions.
 */
export function PositioningMap({ points, market, height = 260 }: { points: PositionPoint[]; market: { priceChangePct: number; oiChangePct: number }; height?: number }) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<PositionPoint | null>(null);
  const reduce = useReducedMotion();
  const valid = useMemo(() => points.filter((p) => Number.isFinite(p.priceChangePct) && Number.isFinite(p.oiChangePct)), [points]);

  const geo = useMemo(() => {
    if (width <= 0) return null;
    const xd = quadrantDomain([...valid.map((p) => p.priceChangePct), market.priceChangePct], 3);
    const yd = quadrantDomain([...valid.map((p) => p.oiChangePct), market.oiChangePct], 4);
    const x = linearScale(xd, [PAD, width - PAD]);
    const y = linearScale(yd, [height - PAD, PAD]);
    const maxOi = Math.max(...valid.map((p) => p.openInterest), 1);
    const r = (oi: number) => 3.5 + Math.sqrt(oi / maxOi) * 6.5;
    const x0 = x(0);
    const y0 = y(0);
    const captions = [
      { text: "New longs", x: width - PAD, y: PAD + CAPTION, anchor: "end" as const, color: tokens.up },
      { text: "New shorts", x: PAD, y: PAD + CAPTION, anchor: "start" as const, color: tokens.down },
      { text: "Longs flushed", x: PAD, y: height - PAD, anchor: "start" as const, color: tokens.down },
      { text: "Shorts closing", x: width - PAD, y: height - PAD, anchor: "end" as const, color: tokens.up },
    ];
    const capW = (t: string) => t.length * CAPTION * 0.6 + 4;
    const obstacles: Rect[] = captions.map((c) => ({
      x: c.anchor === "end" ? c.x - capW(c.text) : c.x,
      y: c.y - CAPTION - 1,
      w: capW(c.text),
      h: CAPTION + 4,
    }));
    const mx = x(market.priceChangePct);
    const my = y(market.oiChangePct);
    const dots = valid.map((p) => ({ p, cx: x(p.priceChangePct), cy: y(p.oiChangePct), r: r(p.openInterest) }));
    const labels = placeLabels(
      [
        ...dots.map((d) => ({ id: d.p.id, x: d.cx, y: d.cy, r: d.r, text: d.p.label, priority: d.p.openInterest })),
        { id: "__market", x: mx, y: my, r: 8, text: "Market", priority: Infinity },
      ],
      [...obstacles],
      { x: 0, y: 0, w: width, h: height },
    );
    return { x0, y0, captions, dots, labels, mx, my };
  }, [valid, market, width, height]);

  return (
    <div>
      <div ref={ref} className="relative w-full select-none" style={{ height }} onPointerLeave={() => setHover(null)}>
        {geo && (
          <svg width={width} height={height} role="img" aria-label="Futures positioning map: 24 hour price change against open interest change">
            <rect x={geo.x0} y={0} width={width - geo.x0} height={geo.y0} fill={tokens.up} fillOpacity={0.04} />
            <rect x={0} y={geo.y0} width={geo.x0} height={height - geo.y0} fill={tokens.down} fillOpacity={0.05} />
            <line x1={geo.x0} x2={geo.x0} y1={0} y2={height} stroke={tokens.lineStrong} />
            <line x1={0} x2={width} y1={geo.y0} y2={geo.y0} stroke={tokens.lineStrong} />
            {geo.captions.map((c) => (
              <text key={c.text} x={c.x} y={c.y} textAnchor={c.anchor} fontSize={CAPTION} fill={c.color} fillOpacity={0.7}>
                {c.text}
              </text>
            ))}
            {geo.dots.map(({ p, cx, cy, r }, i) => {
              const color = p.priceChangePct >= 0 ? tokens.up : tokens.down;
              const hot = hover?.id === p.id;
              const label = geo.labels.get(p.id);
              return (
                <motion.g
                  key={p.id}
                  onPointerEnter={() => setHover(p)}
                  initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ duration: 0.5, delay: reduce ? 0 : 0.1 + i * 0.05, ease: tokens.easeOut }}
                >
                  <circle cx={cx} cy={cy} r={r + 6} fill="transparent" />
                  <circle cx={cx} cy={cy} r={r} fill={color} fillOpacity={hot ? 0.55 : 0.28} stroke={color} strokeWidth={1.25} />
                  {label && (
                    <text x={label.x} y={label.y} textAnchor={label.anchor} fontSize={10} fill={hot ? tokens.text : tokens.text2}>
                      {p.label}
                    </text>
                  )}
                </motion.g>
              );
            })}
            <circle cx={geo.mx} cy={geo.my} r={6} fill={tokens.bg} stroke={tokens.accent} strokeWidth={2} />
            <circle cx={geo.mx} cy={geo.my} r={2} fill={tokens.accent} />
            {geo.labels.get("__market") && (
              <text x={geo.labels.get("__market")!.x} y={geo.labels.get("__market")!.y} textAnchor={geo.labels.get("__market")!.anchor} fontSize={10} fontWeight={600} fill={tokens.accent}>
                Market
              </text>
            )}
          </svg>
        )}
        {hover && geo && (
          <div
            className="pointer-events-none absolute z-10 rounded-md border border-line-strong bg-surface-3/95 px-2.5 py-2 text-xs shadow-lg backdrop-blur"
            style={{
              left: Math.min((geo.dots.find((d) => d.p.id === hover.id)?.cx ?? 0) + 14, width - 150),
              top: Math.max(0, (geo.dots.find((d) => d.p.id === hover.id)?.cy ?? 0) - 30),
            }}
          >
            <p className="font-medium text-text">{hover.label}</p>
            <p className="num text-text-2">Price {formatPct(hover.priceChangePct)}</p>
            <p className="num text-text-2">Open interest {formatPct(hover.oiChangePct)}</p>
            <p className="num text-text-3">{formatUsd(hover.openInterest)} open</p>
          </div>
        )}
      </div>
      <p className="mt-2 flex justify-between text-[10px] text-text-3">
        <span>← price down · price up →</span>
        <span>↑ more futures bets · ↓ fewer</span>
      </p>
    </div>
  );
}
