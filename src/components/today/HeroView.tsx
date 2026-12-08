"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { AreaChart } from "../charts/AreaChart";
import { RevealNumber } from "../ui/RevealNumber";
import { Delta } from "../ui/Delta";
import { PeriodSwitch } from "../ui/PeriodSwitch";
import { ShareButtons } from "../ui/ShareButtons";
import { SharePart } from "../ui/SharePart";
import { tokens } from "@/lib/design/tokens";
import { formatPct, formatSignedUsd, formatTimeUtc, formatUsd } from "@/lib/format";
import type { DigestLine } from "@/lib/market/digest";
import type { Overview } from "@/lib/market/data/overview";
import { PERIOD_LABEL, PERIOD_SPAN, type Period } from "@/lib/market/series";

const TONE = { up: "bg-up", down: "bg-down", neutral: "bg-text-3" } as const;

export function HeroView({ overview, digest, dateLabel }: { overview: Overview; digest: DigestLine[]; dateLabel: string }) {
  const [period, setPeriod] = useState<Period>(() => (["1D", "1W", "1M"] as Period[]).find((p) => overview.change[p]) ?? "1D");
  const reduce = useReducedMotion();
  const change = overview.change[period];
  const available = (["1D", "1W", "1M"] as Period[]).filter((p) => overview.change[p]);

  return (
    <section className="grid gap-6 lg:grid-cols-[1.05fr_1fr]">
      <div className="flex min-w-0 flex-col gap-8 py-2 lg:pt-4">
        <div>
          <p className="eyebrow">Market brief · {dateLabel}</p>
          <h1 className="mt-3 text-3xl font-medium leading-[1.1] tracking-[-0.03em] text-text sm:text-[2.6rem]">
            {digest[0]?.text ?? "Today in crypto"}
          </h1>
        </div>
        <ul className="space-y-3">
          {digest.slice(1).map((l, i) => (
            <motion.li
              key={l.topic}
              className="flex gap-3 text-[15px] leading-relaxed text-text-2"
              initial={reduce ? false : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.15 + i * 0.08, ease: tokens.easeOut }}
            >
              <span className={`mt-2 size-1.5 shrink-0 rounded-full ${TONE[l.tone]}`} aria-hidden />
              <span>{l.text}</span>
            </motion.li>
          ))}
        </ul>
      </div>

      <div className="card min-w-0 p-5 sm:p-6" data-share-card>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Total crypto market</p>
            <div className="mt-2 flex flex-wrap items-baseline gap-3">
              <RevealNumber value={overview.totalMarketCap} format={(v) => formatUsd(v)} className="num text-4xl font-medium tracking-tight" />
              {change && <Delta pct={change.pct} size="md" />}
            </div>
            <p className="mt-1 text-xs text-text-3">
              {change ? (
                <>
                  <span className="num">{formatSignedUsd(change.abs)}</span> {PERIOD_LABEL[period]}
                  {period !== "1D" && <> (since {formatTimeUtc(change.fromT, { time: false })})</>}
                </>
              ) : (
                "No comparison available"
              )}
            </p>
          </div>
          <div className="flex items-start gap-2">
            <PeriodSwitch value={period} onChange={setPeriod} available={available} />
            <ShareButtons name="Total crypto market" />
          </div>
        </div>
        <SharePart
          className="mt-5"
          label={`Market value chart · ${PERIOD_SPAN[period]} · ${formatUsd(overview.totalMarketCap)}${change ? ` (${formatPct(change.pct)})` : ""}`}
        >
          <AreaChart
            key={period}
            series={overview.chart[period]}
            height={190}
            formatValue={(v) => formatUsd(v)}
            formatTime={(t) => formatTimeUtc(t, { time: period === "1D" })}
            ariaLabel={`Total crypto market cap over ${period}`}
          />
        </SharePart>
        <dl className="mt-5 grid grid-cols-2 gap-x-6 gap-y-4 border-t border-line pt-4 sm:grid-cols-4">
          <Stat label="24h volume" value={formatUsd(overview.totalVolume)} sub={overview.volumeChange24hPct !== null ? `${formatPct(overview.volumeChange24hPct)} vs yesterday` : undefined} />
          <Stat label="BTC dominance" value={`${overview.dominance.btc.toFixed(1)}%`} sub="of total market cap" />
          <Stat label="ETH dominance" value={`${overview.dominance.eth.toFixed(1)}%`} sub="of total market cap" />
          <Stat label="Coins tracked" value={overview.activeCoins.toLocaleString("en-US")} sub={`${overview.markets.toLocaleString("en-US")} exchanges`} />
        </dl>
        {overview.totalSource === "chart" && (
          <p className="mt-4 text-[11px] leading-relaxed text-text-3">
            CoinGecko&apos;s live market total didn&apos;t match its own top 100 coins, so this uses its hourly chart from{" "}
            {formatTimeUtc(overview.updatedAt)} instead.
            {!overview.change["1D"] && " That chart's 24 hour change didn't match the top 100 coins either, so the change since yesterday is left out."}
          </p>
        )}
      </div>
    </section>
  );
}

function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div>
      <dt className="text-[11px] text-text-3">{label}</dt>
      <dd className="num mt-0.5 text-base text-text">{value}</dd>
      {sub && <dd className="text-[11px] text-text-3">{sub}</dd>}
    </div>
  );
}
