"use client";

import { useMemo, useState } from "react";
import { MultiLineChart, type Line } from "../charts/MultiLineChart";
import { DeltaText } from "../ui/Delta";
import { PeriodSwitch } from "../ui/PeriodSwitch";
import { tokens } from "@/lib/design/tokens";
import { formatTimeUtc } from "@/lib/format";
import type { TradfiAsset } from "@/lib/market/data/sections";
import { PERIOD_LABEL, type Period } from "@/lib/market/series";

const COLOR: Record<string, string> = {
  bitcoin: "#f7931a",
  ethereum: "#8c9eff",
  solana: "#2fd5c8",
  gold: tokens.warn,
  silver: "#c0c7d1",
  "spdr-s-p-500-etf-trust": tokens.accent,
  "invesco-qqq-etf": "#b48cff",
  nvidia: tokens.up,
};

export function TradfiView({ assets }: { assets: TradfiAsset[] }) {
  const [period, setPeriod] = useState<Period>("1W");
  const lines: Line[] = useMemo(
    () =>
      assets
        .filter((a) => a.index[period])
        .map((a) => ({ id: a.id, label: a.label, color: COLOR[a.id] ?? tokens.text3, series: a.index[period]!, emphasis: a.kind === "crypto" })),
    [assets, period],
  );
  const ranked = [...assets].filter((a) => a.change[period] !== undefined).sort((a, b) => b.change[period]! - a.change[period]!);
  const btc = assets.find((a) => a.id === "bitcoin")?.change[period];
  const spx = assets.find((a) => a.id === "spdr-s-p-500-etf-trust")?.change[period];
  const gold = assets.find((a) => a.id === "gold")?.change[period];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-2">
          {btc !== undefined && spx !== undefined && gold !== undefined && (
            <>
              Bitcoin {btc >= spx ? "beat" : "lagged"} the S&amp;P 500 and {btc >= gold ? "beat" : "lagged"} gold {PERIOD_LABEL[period].replace("vs ", "since ")}.
            </>
          )}
        </p>
        <PeriodSwitch value={period} onChange={setPeriod} />
      </div>
      <div className="grid gap-6 lg:grid-cols-[1fr_14rem]">
        <MultiLineChart key={period} lines={lines} height={280} formatTime={(t) => formatTimeUtc(t, { time: period === "1D" })} ariaLabel={`Performance comparison over ${period}`} />
        <ol className="space-y-1.5 text-sm">
          {ranked.map((a, i) => (
            <li key={a.id} className="flex items-center justify-between gap-2 border-b border-line pb-1.5 last:border-0">
              <span className="flex items-center gap-2 text-text-2">
                <span className="num w-3 text-[11px] text-text-3">{i + 1}</span>
                <span className="size-2 rounded-full" style={{ background: COLOR[a.id] ?? tokens.text3 }} />
                {a.label}
                <span className="text-[10px] uppercase tracking-wide text-text-3">{a.kind}</span>
              </span>
              <DeltaText pct={a.change[period]} />
            </li>
          ))}
        </ol>
      </div>
      <p className="text-[11px] text-text-3">Stocks, ETFs and commodities use CoinGecko&apos;s tokenized prices, which trade around the clock.</p>
    </div>
  );
}
