"use client";

import { useState } from "react";
import { AreaChart } from "../charts/AreaChart";
import { CoinIcon } from "../ui/CoinIcon";
import { CoinLink } from "../ui/CoinLink";
import { RevealNumber } from "../ui/RevealNumber";
import { Delta } from "../ui/Delta";
import { PeriodSwitch } from "../ui/PeriodSwitch";
import { formatPct, formatPrice, formatTimeUtc, formatUsd } from "@/lib/format";
import type { AssetDetail } from "@/lib/market/data/overview";
import { PERIOD_LABEL, PERIOD_SPAN, type Period } from "@/lib/market/series";
import { SharePart } from "../ui/SharePart";

export function AssetView({ asset, linked = false }: { asset: AssetDetail; linked?: boolean }) {
  const [period, setPeriod] = useState<Period>("1D");
  const change = asset.change[period];
  const available = (["1D", "1W", "1M"] as Period[]).filter((p) => asset.change[p]);
  return (
    <div>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-center gap-3">
          {linked ? (
            <CoinLink id={asset.id} className="shrink-0 rounded-full" decorative>
              <CoinIcon src={asset.image} symbol={asset.symbol} size={36} />
            </CoinLink>
          ) : (
            <CoinIcon src={asset.image} symbol={asset.symbol} size={36} />
          )}
          <div>
            <div className="flex items-baseline gap-2.5">
              <RevealNumber value={asset.price} format={formatPrice} className="num text-3xl font-medium tracking-tight" />
              {change && <Delta pct={change.pct} size="md" />}
            </div>
            <p className="text-xs text-text-3">
              {linked ? <CoinLink id={asset.id}>{asset.name}</CoinLink> : asset.name} · {PERIOD_LABEL[period]}
            </p>
          </div>
        </div>
        <PeriodSwitch value={period} onChange={setPeriod} available={available} />
      </div>
      <SharePart className="mt-5" label={`${asset.name} price chart · ${PERIOD_SPAN[period]} · ${formatPrice(asset.price)}${change ? ` (${formatPct(change.pct)})` : ""}`}>
        <AreaChart
          key={period}
          series={asset.chart[period]}
          height={170}
          formatValue={formatPrice}
          formatTime={(t) => formatTimeUtc(t)}
          ariaLabel={`${asset.name} price over ${period}`}
        />
      </SharePart>
      <RangeBar series={asset.chart[period]} price={asset.price} period={period} />
      <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-line pt-4 text-sm">
        <div>
          <dt className="text-[11px] text-text-3">Market cap</dt>
          <dd className="num text-text">{formatUsd(asset.marketCap)}</dd>
        </div>
        <div>
          <dt className="text-[11px] text-text-3">24h volume</dt>
          <dd className="num text-text">{formatUsd(asset.volume24h)}</dd>
        </div>
      </dl>
    </div>
  );
}

function RangeBar({ series, price, period }: { series: [number, number][]; price: number; period: Period }) {
  if (series.length < 2 || !Number.isFinite(price)) return null;
  const values = series.map((p) => p[1]);
  const lo = Math.min(...values, price);
  const hi = Math.max(...values, price);
  const pos = hi > lo ? ((price - lo) / (hi - lo)) * 100 : 50;
  const fromHigh = ((price - hi) / hi) * 100;
  const span = period === "1D" ? "24h" : period === "1W" ? "7-day" : "30-day";
  return (
    <div className="mt-5">
      <div className="mb-1.5 flex justify-between text-[11px] text-text-3">
        <span>{span} range</span>
        <span className="num">{Math.abs(fromHigh) < 0.05 ? "at the high" : `${formatPct(fromHigh)} from the high`}</span>
      </div>
      <div className="relative h-1.5 rounded-full bg-gradient-to-r from-down/50 via-surface-3 to-up/50">
        <span className="absolute top-1/2 size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-bg bg-text" style={{ left: `${pos}%` }} />
      </div>
      <div className="num mt-1.5 flex justify-between text-[11px] text-text-2">
        <span>{formatPrice(lo)}</span>
        <span>{formatPrice(hi)}</span>
      </div>
    </div>
  );
}
