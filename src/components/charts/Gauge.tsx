"use client";

import { animate, motion, useMotionValue, useReducedMotion, useTransform } from "motion/react";
import { useEffect } from "react";
import { gaugeArc, gaugePoint } from "@/lib/charts/geometry";
import { tokens } from "@/lib/design/tokens";

/** Fear & Greed bands, left (fear) to right (greed). Matches lib/market/sentiment.ts. */
const BANDS = [
  { from: 0, to: 24, color: tokens.down },
  { from: 25, to: 44, color: "#ff9a62" },
  { from: 45, to: 55, color: tokens.text3 },
  { from: 56, to: 75, color: "#8fdc7a" },
  { from: 76, to: 100, color: tokens.up },
];

export function bandColor(value: number): string {
  return (BANDS.find((b) => value <= b.to) ?? BANDS[BANDS.length - 1]).color;
}

/** Semicircle gauge with an animated needle and count-up value. */
export function Gauge({ value, label, size = 220 }: { value: number; label: string; size?: number }) {
  const reduce = useReducedMotion();
  const cx = size / 2;
  const cy = size * 0.55;
  const radius = size * 0.42;
  const v = useMotionValue(reduce ? value : 0);
  const display = useTransform(v, (x) => Math.round(x).toString());
  // Needle tip follows the animated value along the arc (computed, not CSS-rotated, so it works in every browser).
  const tipX = useTransform(v, (x) => gaugePoint(x, cx, cy, radius - 18)[0]);
  const tipY = useTransform(v, (x) => gaugePoint(x, cx, cy, radius - 18)[1]);

  useEffect(() => {
    if (reduce) {
      v.set(value);
      return;
    }
    const c = animate(v, value, { duration: 1.4, ease: tokens.easeOut });
    return () => c.stop();
  }, [value, reduce, v]);

  return (
    <div className="flex flex-col items-center" style={{ width: size }}>
      <svg width={size} height={cy + 8} role="img" aria-label={`Fear and greed index ${value}, ${label}`}>
        {BANDS.map((b) => (
          <path
            key={b.from}
            d={gaugeArc(b.from + 0.8, b.to - 0.8, cx, cy, radius)}
            stroke={b.color}
            strokeOpacity={0.28}
            strokeWidth={10}
            strokeLinecap="round"
            fill="none"
          />
        ))}
        <motion.path
          d={gaugeArc(0.8, Math.max(1, value), cx, cy, radius)}
          stroke={bandColor(value)}
          strokeWidth={10}
          strokeLinecap="round"
          fill="none"
          initial={reduce ? false : { pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 1.4, ease: tokens.easeOut }}
        />
        <motion.line x1={cx} y1={cy} x2={tipX} y2={tipY} stroke={tokens.text} strokeWidth={2} strokeLinecap="round" />
        <circle cx={cx} cy={cy} r={5} fill={tokens.text} />
      </svg>
      <div className="-mt-1 flex flex-col items-center">
        <motion.span className="num text-4xl font-medium tracking-tight">{display}</motion.span>
        <span className="text-sm" style={{ color: bandColor(value) }}>
          {label}
        </span>
      </div>
    </div>
  );
}
