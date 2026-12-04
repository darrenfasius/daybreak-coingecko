"use client";

import { motion, useInView, useReducedMotion } from "motion/react";
import { useRef, useState } from "react";
import { tokens } from "@/lib/design/tokens";
import { SHARE_REVEAL_ATTR } from "@/lib/share/attrs";
import { formatPct, formatTimeUtc, formatUsd } from "@/lib/format";
import { PERIOD_LABEL, PERIOD_SPAN, PERIODS, type Period } from "@/lib/market/series";
import type { StablecoinView } from "@/lib/market/stablecoins";
import { AreaChart } from "../charts/AreaChart";
import { CoinIcon } from "../ui/CoinIcon";
import { CoinLink } from "../ui/CoinLink";
import { PeriodSwitch } from "../ui/PeriodSwitch";
import { SharePart } from "../ui/SharePart";

const TONE_TEXT = { up: "text-up", down: "text-down", neutral: "text-text-2" } as const;
const signedUsd = (v: number) => `${v > 0 ? "+" : v < 0 ? "−" : ""}${formatUsd(Math.abs(v))}`;

export function StablecoinsView({ data }: { data: StablecoinView }) {
  const available = PERIODS.filter((p) => data.periods[p]);
  const [period, setPeriod] = useState<Period>(available.includes("1W") ? "1W" : (available[0] ?? "1D"));
  const reduce = useReducedMotion();
  const current = data.periods[period];
  const rows = data.rows.filter((r) => r.change[period]);
  const max = Math.max(...rows.map((r) => Math.abs(r.change[period]!.abs)), 1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-[11px] text-text-3">Supply of the {data.coins} largest stablecoins</p>
          <div className="mt-1 flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className="num text-3xl tracking-tight text-text">{formatUsd(data.total)}</span>
            {current && (
              <span className={`num text-sm ${TONE_TEXT[current.tone]}`}>
                {signedUsd(current.change.abs)} ({formatPct(current.change.pct, { digits: 2 })}) {PERIOD_LABEL[period]}
              </span>
            )}
          </div>
        </div>
        <PeriodSwitch value={period} onChange={setPeriod} available={available} />
      </div>

      {current && <p className={`text-[15px] leading-relaxed ${current.tone === "neutral" ? "text-text" : TONE_TEXT[current.tone]}`}>{current.text}</p>}

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)]">
        <SharePart label={`Total stablecoin supply chart · ${PERIOD_SPAN[period]}`} note={current?.text}>
          {current && current.series.length > 1 && (
            <AreaChart
              key={period}
              series={current.series}
              height={240}
              formatValue={(v) => formatUsd(v)}
              formatTime={(t) => formatTimeUtc(t, { time: period === "1D" })}
              ariaLabel={`Total stablecoin supply, ${PERIOD_LABEL[period]}`}
            />
          )}
        </SharePart>
        <SharePart
          label={`Minted and redeemed by stablecoin · ${PERIOD_SPAN[period]}`}
          note="Each stablecoin is worth about $1, so a change in its market value is dollars minted or redeemed, not a price move."
        >
          <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 pb-2 text-[11px] text-text-3 sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)_6.5rem]">
            <span>Stablecoin</span>
            <span className="col-span-2 row-start-2 mt-1 flex justify-between sm:col-span-1 sm:row-start-auto sm:mt-0">
              <span>← redeemed</span>
              <span>minted →</span>
            </span>
            <span className="text-right">Change</span>
          </div>
          <ul className="divide-y divide-line">
            {rows.map((r, i) => {
              const c = r.change[period]!;
              const tone = Math.abs(c.pct) < 0.05 ? "neutral" : c.abs > 0 ? "up" : "down";
              return (
                <li key={r.id} className="relative grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-2 py-2.5 text-sm sm:grid-cols-[minmax(0,9rem)_minmax(0,1fr)_6.5rem] sm:gap-y-0">
                  <span className="flex min-w-0 items-center gap-2.5">
                    <CoinIcon src={r.image} symbol={r.symbol} size={22} />
                    <span className="min-w-0">
                      <CoinLink id={r.id} stretch className="block truncate font-medium text-text">
                        {r.symbol}
                      </CoinLink>
                      <span className="num block text-[10px] text-text-3">{formatUsd(r.supply)} supply</span>
                    </span>
                  </span>
                  <span className="col-span-2 row-start-2 sm:col-span-1 sm:row-start-auto">
                    <ChangeBar width={(Math.abs(c.abs) / max) * 50} up={c.abs >= 0} delay={i * 0.04} reduce={!!reduce} />
                  </span>
                  <span className={`num text-right text-xs ${TONE_TEXT[tone]}`}>
                    {signedUsd(c.abs)}
                    <span className="block text-[10px] text-text-3">{formatPct(c.pct, { digits: 2 })}</span>
                  </span>
                </li>
              );
            })}
          </ul>
        </SharePart>
      </div>

      <p className="text-[11px] leading-relaxed text-text-3">
        Each stablecoin is worth about $1, so a change in its market value is dollars minted or redeemed, not a price move.
      </p>
    </div>
  );
}

function ChangeBar({ width, up, delay, reduce }: { width: number; up: boolean; delay: number; reduce: boolean }) {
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
