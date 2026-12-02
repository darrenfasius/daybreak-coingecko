"use client";

import { motion, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";
import { MultiLineChart, type Line } from "../charts/MultiLineChart";
import { PeriodSwitch } from "../ui/PeriodSwitch";
import { tokens } from "@/lib/design/tokens";
import { formatPct, formatTimeUtc } from "@/lib/format";
import type { TradfiAsset } from "@/lib/market/data/sections";
import { PERIOD_LABEL, type Period } from "@/lib/market/series";

const BITCOIN = "bitcoin";
const BTC_COLOR = "#f7931a";
const KIND_LABEL: Record<TradfiAsset["kind"], string> = { crypto: "Crypto", stock: "Stock", etf: "Index", commodity: "Commodity" };

/**
 * Crypto vs traditional assets, made readable:
 *  1. one ranked bar per asset (growing left/right from 0), the main read;
 *  2. a head-to-head chart of just two lines, Bitcoin vs the asset you pick.
 */
export function TradfiView({ assets }: { assets: TradfiAsset[] }) {
  const [period, setPeriod] = useState<Period>("1W");
  const [rival, setRival] = useState("spdr-s-p-500-etf-trust");
  const reduce = useReducedMotion();

  const ranked = useMemo(
    () => assets.filter((a) => a.change[period] !== undefined).sort((a, b) => b.change[period]! - a.change[period]!),
    [assets, period],
  );
  const maxAbs = Math.max(...ranked.map((a) => Math.abs(a.change[period]!)), 0.1);
  const btc = assets.find((a) => a.id === BITCOIN);
  const other = assets.find((a) => a.id === rival);
  const lines: Line[] = [btc, other]
    .filter((a): a is TradfiAsset => !!a && !!a.index[period])
    .map((a) => ({ id: a.id, label: a.label, color: a.id === BITCOIN ? BTC_COLOR : tokens.accent, series: a.index[period]!, emphasis: true }));
  const b = btc?.change[period];
  const o = other?.change[period];
  const gap = b !== undefined && o !== undefined ? b - o : undefined;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-2">Ranked by performance {PERIOD_LABEL[period].replace("vs ", "since ")}. Pick an asset to compare with Bitcoin.</p>
        <PeriodSwitch value={period} onChange={setPeriod} />
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Ranked bars */}
        <ol className="space-y-1">
          {ranked.map((a, i) => {
            const pct = a.change[period]!;
            const w = (Math.abs(pct) / maxAbs) * 50;
            const isBtc = a.id === BITCOIN;
            const selected = a.id === rival;
            return (
              <li key={a.id}>
                <button
                  type="button"
                  disabled={isBtc}
                  onClick={() => setRival(a.id)}
                  aria-pressed={selected}
                  className={`grid w-full grid-cols-[1.25rem_minmax(0,7.5rem)_1fr_3.75rem] items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors ${
                    selected ? "bg-accent-soft" : isBtc ? "bg-surface-3/60" : "hover:bg-surface-3/50"
                  }`}
                >
                  <span className="num text-[11px] text-text-3">{i + 1}</span>
                  <span className="truncate">
                    <span className={isBtc || selected ? "text-text" : "text-text-2"}>{a.label}</span>
                    <span className="ml-1.5 text-[10px] text-text-3">{KIND_LABEL[a.kind]}</span>
                  </span>
                  <span className="relative h-4">
                    <span className="absolute inset-y-0 left-1/2 w-px bg-line-strong" />
                    <motion.span
                      className="absolute inset-y-0.5 rounded-[3px]"
                      style={{
                        background: isBtc ? BTC_COLOR : pct >= 0 ? tokens.up : tokens.down,
                        opacity: isBtc || selected ? 1 : 0.7,
                        left: pct >= 0 ? "50%" : undefined,
                        right: pct >= 0 ? undefined : "50%",
                        transformOrigin: pct >= 0 ? "left" : "right",
                      }}
                      initial={false}
                      animate={{ width: `${Math.max(w, 0.8)}%` }}
                      transition={{ duration: reduce ? 0 : 0.6, delay: reduce ? 0 : i * 0.03, ease: tokens.easeOut }}
                    />
                  </span>
                  <span className={`num text-right ${pct > 0.05 ? "text-up" : pct < -0.05 ? "text-down" : "text-text-2"}`}>{formatPct(pct)}</span>
                </button>
              </li>
            );
          })}
        </ol>

        {/* Head to head */}
        <div className="rounded-xl border border-line bg-bg/40 p-4">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-[11px] text-text-3">Head to head</p>
              <p className="mt-0.5 text-sm text-text">
                <span style={{ color: BTC_COLOR }}>Bitcoin</span> vs <span className="text-accent">{other?.label ?? "n/a"}</span>
              </p>
            </div>
            {gap !== undefined && (
              <p className="text-right text-xs text-text-2">
                Bitcoin {gap >= 0 ? "ahead" : "behind"} by
                <span className={`num block text-base ${gap >= 0 ? "text-up" : "text-down"}`}>{Math.abs(gap).toFixed(1)} pts</span>
              </p>
            )}
          </div>
          <div className="mt-4">
            {lines.length === 2 ? (
              <MultiLineChart
                key={`${period}-${rival}`}
                lines={lines}
                height={200}
                formatTime={(t) => formatTimeUtc(t, { time: period !== "1M" })}
                ariaLabel={`Bitcoin vs ${other?.label} over ${period}`}
              />
            ) : (
              <p className="py-10 text-center text-sm text-text-3">No price history for this period.</p>
            )}
          </div>
        </div>
      </div>

      <p className="text-[11px] text-text-3">Stocks, indexes and commodities use CoinGecko&apos;s tokenized prices, which trade around the clock.</p>
    </div>
  );
}
