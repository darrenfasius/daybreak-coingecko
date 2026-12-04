"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef } from "react";
import { tokens } from "@/lib/design/tokens";
import { SHARE_REVEAL_ATTR } from "@/lib/share/attrs";
import { formatAgo, formatUsd } from "@/lib/format";
import type { WhaleWatch } from "@/lib/market/activity";
import { CoinIcon } from "../ui/CoinIcon";
import { CoinLink } from "../ui/CoinLink";

export function WhaleWatchView({ w, now }: { w: WhaleWatch; now: number }) {
  const reduce = useReducedMotion();
  const max = Math.max(...w.rows.map((r) => Math.abs(r.net)), 1);
  return (
    <div className="space-y-5">
      <p className="text-[15px] leading-relaxed text-text">{w.headline}</p>

      <div>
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
                      {r.active ? `${r.buys.count} buy${r.buys.count === 1 ? "" : "s"} · ${r.sells.count} sell${r.sells.count === 1 ? "" : "s"}` : `no trades over ${formatUsd(w.threshold)}`}
                      {r.dexVolume24h !== null && ` · ${formatUsd(r.dexVolume24h)} DEX volume`}
                    </span>
                  </span>
                </span>
                <span className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
                  {r.active ? <NetBar width={width} up={up} delay={i * 0.05} reduce={!!reduce} /> : <span className="relative block h-3" aria-hidden><span className="absolute inset-y-[-3px] left-1/2 w-px bg-line" /></span>}
                </span>
                <span className={`num text-right ${!r.active ? "text-text-3" : r.tone === "neutral" ? "text-text-2" : up ? "text-up" : "text-down"}`}>
                  {r.active ? `${up ? "+" : "\u2212"}${formatUsd(Math.abs(r.net))}` : "quiet"}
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
        <span>Counts swaps over {formatUsd(w.threshold)} in Solana DEX pools. Trades on centralized exchanges aren&apos;t included.</span>
      </div>
    </div>
  );
}

function NetBar({ width, up, delay, reduce }: { width: number; up: boolean; delay: number; reduce: boolean }) {
  const ref = useRef<HTMLSpanElement>(null);
  const seen = useInView(ref, { once: true });
  return (
    <span ref={ref} className="relative block h-3" aria-hidden>
      <span className="absolute inset-y-[-3px] left-1/2 w-px bg-line-strong" />
      <motion.span
        {...{ [SHARE_REVEAL_ATTR]: "" }}
        className={`absolute inset-y-0 rounded-sm ${up ? "origin-left bg-up" : "origin-right bg-down"}`}
        style={{ width: `${Math.max(width, 1)}%`, left: up ? "50%" : undefined, right: up ? undefined : "50%" }}
        initial={reduce ? false : { scaleX: 0 }}
        animate={reduce || seen ? { scaleX: 1 } : { scaleX: 0 }}
        transition={{ duration: 0.6, delay, ease: tokens.easeOut }}
      />
    </span>
  );
}
