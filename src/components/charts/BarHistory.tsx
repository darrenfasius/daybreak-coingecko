"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { tokens } from "@/lib/design/tokens";

/** Compact vertical bar history (e.g. 30 days of Fear & Greed), with hover readout. */
export function BarHistory({
  points,
  max = 100,
  height = 64,
  colorFor,
  formatTime,
  formatValue = (v) => String(Math.round(v)),
  ariaLabel,
}: {
  points: [number, number][];
  max?: number;
  height?: number;
  colorFor: (v: number) => string;
  formatTime: (t: number) => string;
  formatValue?: (v: number) => string;
  ariaLabel: string;
}) {
  const reduce = useReducedMotion();
  const [hover, setHover] = useState<number | null>(null);
  const h = hover !== null ? points[hover] : null;
  return (
    <div>
      <div className="flex items-end gap-[3px]" style={{ height }} role="img" aria-label={ariaLabel} onPointerLeave={() => setHover(null)}>
        {points.map(([t, v], i) => (
          <motion.div
            key={t}
            className="flex-1 rounded-t-[2px]"
            style={{ background: colorFor(v), opacity: hover === null || hover === i ? 0.9 : 0.35, transformOrigin: "bottom", height: `${Math.max(4, (v / max) * 100)}%` }}
            initial={reduce ? false : { scaleY: 0 }}
            whileInView={{ scaleY: 1 }}
            viewport={{ once: true }}
            transition={{ duration: 0.5, delay: i * 0.015, ease: tokens.easeOut }}
            onPointerEnter={() => setHover(i)}
          />
        ))}
      </div>
      <div className="mt-1.5 flex h-4 justify-between text-[10px] text-text-3">
        {h ? (
          <span>
            {formatTime(h[0])} · <span className="num text-text-2">{formatValue(h[1])}</span>
          </span>
        ) : (
          <>
            <span>{points[0] && formatTime(points[0][0])}</span>
            <span>{points.length > 0 && formatTime(points[points.length - 1][0])}</span>
          </>
        )}
      </div>
    </div>
  );
}
