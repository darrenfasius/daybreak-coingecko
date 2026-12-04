"use client";

import { motion, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";
import { MultiLineChart, type Line } from "../charts/MultiLineChart";
import { PeriodSwitch } from "../ui/PeriodSwitch";
import { SharePart } from "../ui/SharePart";
import { tokens } from "@/lib/design/tokens";
import { formatPct, formatTimeUtc } from "@/lib/format";
import type { TradfiAsset } from "@/lib/market/data/sections";
import { PERIOD_LABEL, PERIOD_SPAN, type Period } from "@/lib/market/series";
import { SHARE_IGNORE_ATTR } from "@/lib/share/attrs";

const BITCOIN = "bitcoin";
const BTC_COLOR = "#f7931a";
const MAX_PICKS = 3;
const TOKENIZED_NOTE = "Stocks, indexes and commodities use CoinGecko's tokenized prices, which trade around the clock.";
const PICK_COLORS = [tokens.accent, "#b18cff", "#f472b6"];
const DEFAULT_PICKS = ["spdr-s-p-500-etf-trust"];
const KIND_LABEL: Record<TradfiAsset["kind"], string> = { crypto: "Crypto", stock: "Stock", etf: "Index", commodity: "Commodity" };

export function TradfiView({ assets }: { assets: TradfiAsset[] }) {
  const [period, setPeriod] = useState<Period>("1W");
  const [picks, setPicks] = useState<string[]>(() => DEFAULT_PICKS.filter((id) => assets.some((a) => a.id === id)));
  const reduce = useReducedMotion();
  const full = picks.length >= MAX_PICKS;
  const toggle = (id: string) => setPicks((p) => (p.includes(id) ? p.filter((x) => x !== id) : p.length < MAX_PICKS ? [...p, id] : p));
  const colorOf = (id: string) => PICK_COLORS[picks.indexOf(id)] ?? tokens.accent;

  const ranked = useMemo(
    () => assets.filter((a) => a.change[period] !== undefined).sort((a, b) => b.change[period]! - a.change[period]!),
    [assets, period],
  );
  const maxAbs = Math.max(...ranked.map((a) => Math.abs(a.change[period]!)), 0.1);
  const btc = assets.find((a) => a.id === BITCOIN);
  const chosen = picks.map((id) => assets.find((a) => a.id === id)).filter((a): a is TradfiAsset => !!a);
  const lines: Line[] = [btc, ...chosen]
    .filter((a): a is TradfiAsset => !!a && !!a.index[period])
    .map((a) => ({ id: a.id, label: a.label, color: a.id === BITCOIN ? BTC_COLOR : colorOf(a.id), series: a.index[period]!, emphasis: true }));
  const b = btc?.change[period];
  const gaps = chosen.map((a) => {
    const o = a.change[period];
    return { asset: a, gap: b !== undefined && o !== undefined ? b - o : undefined };
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-2">Ranked by performance {PERIOD_LABEL[period].replace("vs ", "since ")}. Pick up to {MAX_PICKS} assets to compare with Bitcoin.</p>
        <PeriodSwitch value={period} onChange={setPeriod} />
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        <SharePart label={`Crypto, stocks and commodities ranked by performance · ${PERIOD_SPAN[period]}`} note={TOKENIZED_NOTE}>
          <ol className="space-y-1">
            {ranked.map((a, i) => {
              const pct = a.change[period]!;
              const w = (Math.abs(pct) / maxAbs) * 50;
              const isBtc = a.id === BITCOIN;
              const selected = picks.includes(a.id);
              const blocked = !selected && full;
              return (
                <li key={a.id}>
                  <button
                    type="button"
                    disabled={isBtc || blocked}
                    onClick={() => toggle(a.id)}
                    aria-pressed={isBtc ? undefined : selected}
                    title={blocked ? `You can compare up to ${MAX_PICKS} assets. Remove one to add another.` : undefined}
                    className={`grid w-full grid-cols-[1.25rem_minmax(0,7.5rem)_1fr_3.75rem] items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors ${
                      selected ? "bg-surface-3" : isBtc ? "bg-surface-3/60" : blocked ? "opacity-50" : "hover:bg-surface-3/50"
                    }`}
                  >
                    <span className="num text-[11px] text-text-3">{i + 1}</span>
                    <span className="flex min-w-0 items-center gap-1.5">
                      {(selected || isBtc) && <span className="size-2 shrink-0 rounded-full" style={{ background: isBtc ? BTC_COLOR : colorOf(a.id) }} />}
                      <span className={`truncate ${isBtc || selected ? "text-text" : "text-text-2"}`}>{a.label}</span>
                      <span className="shrink-0 text-[10px] text-text-3">{KIND_LABEL[a.kind]}</span>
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
        </SharePart>

        <SharePart
          className="rounded-xl border border-line bg-bg/40 p-4"
          label={`Bitcoin vs ${chosen.map((a) => a.label).join(", ") || "other assets"} · ${PERIOD_SPAN[period]}, rebased to 100`}
          note={TOKENIZED_NOTE}
        >
          <div className="flex items-baseline justify-between gap-3">
            <p className="text-[11px] text-text-3">Head to head</p>
            <p {...{ [SHARE_IGNORE_ATTR]: "" }} className="text-[11px] text-text-3">
              {picks.length} of {MAX_PICKS} picked
            </p>
          </div>
          {gaps.length > 0 ? (
            <ul className="mt-2 space-y-1.5">
              {gaps.map(({ asset, gap }) => (
                <li key={asset.id} className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="flex min-w-0 items-center gap-2">
                    <span className="size-2 shrink-0 rounded-full" style={{ background: colorOf(asset.id) }} />
                    <span className="truncate text-text">
                      <span style={{ color: BTC_COLOR }}>Bitcoin</span> vs {asset.label}
                    </span>
                    <button
                      {...{ [SHARE_IGNORE_ATTR]: "" }}
                      type="button"
                      onClick={() => toggle(asset.id)}
                      aria-label={`Remove ${asset.label} from the comparison`}
                      className="shrink-0 rounded px-1 text-xs text-text-3 hover:text-text"
                    >
                      ×
                    </button>
                  </span>
                  {gap === undefined ? (
                    <span className="text-xs text-text-3">n/a</span>
                  ) : (
                    <span className="shrink-0 text-xs text-text-2">
                      {gap >= 0 ? "ahead" : "behind"} by <span className={`num ${gap >= 0 ? "text-up" : "text-down"}`}>{Math.abs(gap).toFixed(1)} pts</span>
                    </span>
                  )}
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 text-sm text-text-2">Pick an asset from the list to compare it with Bitcoin.</p>
          )}
          <div className="mt-4">
            {lines.length >= 2 ? (
              <MultiLineChart
                key={`${period}-${picks.join(",")}`}
                lines={lines}
                height={200}
                formatTime={(t) => formatTimeUtc(t, { time: period !== "1M" })}
                ariaLabel={`Bitcoin vs ${chosen.map((a) => a.label).join(", ")} over ${period}`}
              />
            ) : (
              <p className="py-10 text-center text-sm text-text-3">{chosen.length ? "No price history for this period." : "The chart appears once you pick an asset."}</p>
            )}
          </div>
        </SharePart>
      </div>

      <p className="text-[11px] text-text-3">{TOKENIZED_NOTE}</p>
    </div>
  );
}
