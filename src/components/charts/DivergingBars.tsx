"use client";

import { motion, useReducedMotion } from "motion/react";
import { tokens } from "@/lib/design/tokens";

export interface DivergingRow {
  id: string;
  label: string;
  value: number;
  /** Shown on the far side of the bar, e.g. "+2.1%". */
  sub?: string;
}

/**
 * Horizontal bars growing left (negative) or right (positive) from a centre line.
 * Used for "where value moved": inflows right in green, outflows left in red.
 */
export function DivergingBars({ rows, format }: { rows: DivergingRow[]; format: (v: number) => string }) {
  const reduce = useReducedMotion();
  const max = Math.max(...rows.map((r) => Math.abs(r.value)), 1e-9);
  return (
    <ul className="space-y-1.5">
      {rows.map((r, i) => {
        const w = (Math.abs(r.value) / max) * 50;
        const pos = r.value >= 0;
        return (
          <li key={r.id} className="grid grid-cols-[minmax(0,9rem)_1fr_5.5rem] items-center gap-3 text-sm">
            <span className="truncate text-text-2">{r.label}</span>
            <div className="relative h-6">
              <div className="absolute inset-y-0 left-1/2 w-px bg-line-strong" />
              <motion.div
                className="absolute inset-y-1 rounded-[4px]"
                style={{
                  background: pos ? tokens.up : tokens.down,
                  opacity: 0.85,
                  left: pos ? "50%" : undefined,
                  right: pos ? undefined : "50%",
                  transformOrigin: pos ? "left" : "right",
                  width: `${Math.max(w, 0.6)}%`,
                }}
                initial={reduce ? false : { scaleX: 0 }}
                whileInView={{ scaleX: 1 }}
                viewport={{ once: true, margin: "-40px" }}
                transition={{ duration: 0.7, delay: i * 0.04, ease: tokens.easeOut }}
              />
            </div>
            <span className="num text-right" style={{ color: pos ? tokens.up : tokens.down }}>
              {format(r.value)}
              {r.sub && <span className="block text-[10px] text-text-3">{r.sub}</span>}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
