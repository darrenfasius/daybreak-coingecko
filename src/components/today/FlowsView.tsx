"use client";

import { motion, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";
import { DivergingBars } from "../charts/DivergingBars";
import { PeriodSwitch } from "../ui/PeriodSwitch";
import { SharePart } from "../ui/SharePart";
import { tokens } from "@/lib/design/tokens";
import { formatPct, formatSignedUsd, formatUsd } from "@/lib/format";
import type { FlowsResult } from "@/lib/market/flows";
import { PERIOD_LABEL, PERIOD_SPAN, type Period } from "@/lib/market/series";

export function FlowsView({ flows }: { flows: FlowsResult }) {
  const [period, setPeriod] = useState<Period>("1W");
  const [mode, setMode] = useState<"usd" | "pct">("usd");

  const rows = useMemo(
    () =>
      flows.buckets
        .filter((b) => b.change[period])
        .map((b) => ({
          id: b.id,
          label: b.label,
          value: mode === "usd" ? b.change[period]!.abs : b.change[period]!.pct,
          sub: mode === "usd" ? formatPct(b.change[period]!.pct) : formatSignedUsd(b.change[period]!.abs),
        }))
        .sort((a, b) => b.value - a.value),
    [flows, period, mode],
  );
  const stables = flows.buckets.find((b) => b.id === "stablecoins");
  const sc = stables?.change[period];
  const byPct = flows.buckets.filter((b) => b.id !== "stablecoins" && b.change[period]).sort((a, b) => b.change[period]!.pct - a.change[period]!.pct);
  const best = byPct[0];
  const worst = byPct.at(-1);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-2">
          {best && worst && (
            <>
              <span className="text-text">{best.label}</span> did best (<span className="num">{formatPct(best.change[period]!.pct)}</span>) and{" "}
              <span className="text-text">{worst.label}</span> did worst (<span className="num">{formatPct(worst.change[period]!.pct)}</span>),{" "}
              {PERIOD_LABEL[period]}.
            </>
          )}
        </p>
        <div className="flex items-center gap-2">
          <div className="segmented" role="group" aria-label="Show as">
            <button type="button" aria-pressed={mode === "usd"} onClick={() => setMode("usd")}>
              $
            </button>
            <button type="button" aria-pressed={mode === "pct"} onClick={() => setMode("pct")}>
              %
            </button>
          </div>
          <PeriodSwitch value={period} onChange={setPeriod} />
        </div>
      </div>

      <SharePart
        label={`Value change by part of the market · ${PERIOD_SPAN[period]} · ${mode === "usd" ? "in dollars" : "in %"}`}
        note="Summed from each group's top coins, each coin counted once. For stablecoins this is money minted or redeemed; for everything else it is mostly price."
      >
        <DivergingBars key={`${period}-${mode}`} rows={rows} format={(v) => (mode === "usd" ? formatSignedUsd(v) : formatPct(v))} />
      </SharePart>

      {sc && (
        <div className="rounded-xl border border-line bg-bg/40 p-4">
          <p className="text-[11px] text-text-3">Stablecoin supply · {PERIOD_LABEL[period]}</p>
          <p className="mt-1 text-sm text-text-2">
            <span className={`num ${sc.abs >= 0 ? "text-up" : "text-down"}`}>{formatSignedUsd(sc.abs)}</span> to{" "}
            <span className="num text-text">{formatUsd(stables!.marketCap)}</span>.{" "}
            {sc.abs >= 0
              ? "New stablecoins are being minted: fresh cash is arriving, ready to buy."
              : "Stablecoins are being redeemed: cash is leaving crypto."}
          </p>
        </div>
      )}

      <SharePart label={`Share of tracked market value · change ${PERIOD_LABEL[period]}`}>
        <ShareStrip flows={flows} period={period} />
      </SharePart>

      <p className="text-[11px] leading-relaxed text-text-3">
        Value change of each part of the market, summed from its top coins (each coin counted once; wrapped, bridged and staked
        copies excluded). For stablecoins this is real money minted or redeemed; for everything else it is mostly price.
      </p>
    </div>
  );
}

function ShareStrip({ flows, period }: { flows: FlowsResult; period: Period }) {
  const reduce = useReducedMotion();
  const buckets = [...flows.buckets].filter((b) => b.share.now > 0).sort((a, b) => b.share.now - a.share.now);
  const colors = [tokens.accent, tokens.warn, "#b48cff", "#2fd5c8", "#ff8a5c", tokens.up, "#e879a6", "#9aa5b4", "#6c7685", "#4b5563", "#374151", "#1f2937"];
  return (
    <div>
      <p className="mb-2 text-[11px] text-text-3">Share of tracked market value</p>
      <div className="flex h-3 w-full overflow-hidden rounded-full bg-surface-3">
        {buckets.map((b, i) => (
          <motion.div
            key={b.id}
            title={`${b.label} ${(b.share.now * 100).toFixed(1)}%`}
            style={{ background: colors[i % colors.length], width: `${b.share.now * 100}%` }}
            initial={reduce ? false : { opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.05 }}
          />
        ))}
      </div>
      <ul className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1.5 text-xs sm:grid-cols-3">
        {buckets.map((b, i) => {
          const then = b.share[period];
          const pts = then !== undefined ? (b.share.now - then) * 100 : null;
          return (
            <li key={b.id} className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-1.5 text-text-2">
                <span className="size-2 shrink-0 rounded-sm" style={{ background: colors[i % colors.length] }} />
                <span className="truncate">{b.label}</span>
              </span>
              <span className="num shrink-0 text-text">
                {(b.share.now * 100).toFixed(1)}%
                {pts !== null && Math.abs(pts) >= 0.05 && (
                  <span className={`ml-1 ${pts > 0 ? "text-up" : "text-down"}`}>
                    {pts > 0 ? "+" : "-"}
                    {Math.abs(pts).toFixed(1)}
                  </span>
                )}
              </span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
