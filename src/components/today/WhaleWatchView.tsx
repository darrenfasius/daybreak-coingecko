"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { tokens } from "@/lib/design/tokens";
import { formatAgo, formatUsd } from "@/lib/format";
import type { WhaleWatch } from "@/lib/market/activity";
import { CoinIcon } from "../ui/CoinIcon";
import { CoinLink } from "../ui/CoinLink";

/**
 * Big on-chain trades on top Solana tokens: one row per token with a bar growing left
 * (net selling) or right (net buying) from the centre, scaled to the most one-sided token.
 */
export function WhaleWatchView({ w, now }: { w: WhaleWatch; now: number }) {
  const reduce = useReducedMotion();
  const max = Math.max(...w.rows.map((r) => Math.abs(r.net)), 1);
  const quiet = w.checked - w.rows.length;
  return (
    <div className="space-y-5">
      <p className="text-[15px] leading-relaxed text-text">{w.headline}</p>

      <div>
        {/* Phones: token and net on one line, the bar full width under them. Wider: three columns. */}
        <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 pb-2 text-[11px] text-text-3 sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_7rem]">
          <span>Token</span>
          <span className="col-span-2 row-start-2 mt-1 flex justify-between sm:col-span-1 sm:row-start-auto sm:mt-0">
            <span>← more sold</span>
            <span>more bought →</span>
          </span>
          <span className="text-right">Net</span>
        </div>
        <ul className="divide-y divide-line">
          {w.rows.map((r, i) => {
            const width = (Math.abs(r.net) / max) * 50;
            const up = r.net >= 0;
            return (
              <li key={r.id} className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-2.5 text-sm sm:grid-cols-[minmax(0,10rem)_minmax(0,1fr)_7rem] sm:gap-y-0">
                <span className="flex min-w-0 items-center gap-2.5">
                  <CoinIcon src={r.image} symbol={r.symbol} size={24} />
                  <span className="min-w-0">
                    <CoinLink id={r.id} stretch className="block truncate font-medium text-text">
                      {r.symbol}
                    </CoinLink>
                    <span className="num block text-[10px] text-text-3">
                      {r.buys.count} buy{r.buys.count === 1 ? "" : "s"} · {r.sells.count} sell{r.sells.count === 1 ? "" : "s"}
                    </span>
                  </span>
                </span>
                <span className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
                  <NetBar width={width} up={up} delay={i * 0.05} reduce={!!reduce} />
                </span>
                <span className={`num text-right ${r.tone === "neutral" ? "text-text-2" : up ? "text-up" : "text-down"}`}>
                  {up ? "+" : "−"}
                  {formatUsd(Math.abs(r.net))}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      <div className="flex flex-col gap-1 text-[11px] leading-relaxed text-text-3 sm:flex-row sm:justify-between sm:gap-4">
        {w.biggest && (
          <span>
            Biggest single trade:{" "}
            <span className={w.biggest.kind === "buy" ? "text-up" : "text-down"}>
              {w.biggest.symbol} {w.biggest.kind} of {formatUsd(w.biggest.usd)}
            </span>
            , {formatAgo(w.biggest.at, now)}
          </span>
        )}
        <span>
          Counts trades over {formatUsd(Math.min(...w.rows.map((r) => r.threshold)))}
          {new Set(w.rows.map((r) => r.threshold)).size > 1 ? " (higher for the busiest tokens)" : ""}.
          {quiet > 0 && ` ${quiet} more token${quiet === 1 ? "" : "s"} had no big trades.`}
        </span>
      </div>
    </div>
  );
}

/**
 * Bar from the centre line. The full-width track is what's watched for scrolling into view:
 * the bar itself starts at zero width, which an intersection observer never reports.
 */
function NetBar({ width, up, delay, reduce }: { width: number; up: boolean; delay: number; reduce: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true });
  return (
    <span ref={ref} className="relative block h-3" aria-hidden>
      <span className="absolute inset-y-[-3px] left-1/2 w-px bg-line-strong" />
      <motion.span
        className={`absolute inset-y-0 rounded-sm ${up ? "origin-left bg-up" : "origin-right bg-down"}`}
        style={{ width: `${Math.max(width, 1)}%`, left: up ? "50%" : undefined, right: up ? undefined : "50%" }}
        initial={reduce ? false : { scaleX: 0 }}
        animate={reduce || seen ? { scaleX: 1 } : { scaleX: 0 }}
        transition={{ duration: 0.6, delay, ease: tokens.easeOut }}
      />
    </span>
  );
}
