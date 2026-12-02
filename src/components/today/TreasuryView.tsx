"use client";

import { useState } from "react";
import { formatUsd } from "@/lib/format";
import type { Treasury } from "@/lib/market/data/sections";
import { DeltaText } from "../ui/Delta";

export function TreasuryView({ treasuries }: { treasuries: Treasury[] }) {
  const [coin, setCoin] = useState(treasuries[0]?.coin);
  const t = treasuries.find((x) => x.coin === coin) ?? treasuries[0];
  if (!t) return null;
  const maxValue = Math.max(...t.companies.map((c) => c.valueUsd), 1);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="num text-2xl tracking-tight">{formatUsd(t.totalValueUsd)}</p>
          <p className="text-xs text-text-3">
            {t.totalHoldings.toLocaleString("en-US", { maximumFractionDigits: 0 })} {t.symbol} held by public companies and governments,{" "}
            {t.shareOfSupply.toFixed(2)}% of its market cap
          </p>
        </div>
        <div className="segmented" role="group" aria-label="Asset">
          {treasuries.map((x) => (
            <button key={x.coin} type="button" aria-pressed={x.coin === t.coin} onClick={() => setCoin(x.coin)}>
              {x.symbol}
            </button>
          ))}
        </div>
      </div>
      <div className="-mx-1 overflow-x-auto">
        <table className="w-full min-w-[460px] text-sm">
          <thead>
            <tr className="text-left text-[11px] text-text-3">
              <th className="px-1 pb-2 font-normal">Holder</th>
              <th className="px-1 pb-2 text-right font-normal">Holdings</th>
              <th className="px-1 pb-2 font-normal" />
              <th className="px-1 pb-2 text-right font-normal">Value</th>
              <th className="px-1 pb-2 text-right font-normal" title="Current value vs what they paid">
                vs cost
              </th>
            </tr>
          </thead>
          <tbody>
            {t.companies.map((c) => (
              <tr key={c.name} className="border-t border-line">
                <td className="max-w-44 truncate px-1 py-2 text-text">
                  {c.name}
                  {c.ticker && <span className="ml-1.5 text-[11px] text-text-3">{c.ticker}</span>}
                </td>
                <td className="num px-1 py-2 text-right text-text-2">{c.holdings.toLocaleString("en-US", { maximumFractionDigits: 0 })}</td>
                <td className="w-24 px-1 py-2">
                  <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                    <div className="h-full rounded-full bg-accent/70" style={{ width: `${(c.valueUsd / maxValue) * 100}%` }} />
                  </div>
                </td>
                <td className="num px-1 py-2 text-right text-text">{formatUsd(c.valueUsd)}</td>
                <td className="px-1 py-2 text-right">{c.pnlPct !== null ? <DeltaText pct={c.pnlPct} /> : <span className="text-[11px] text-text-3">n/a</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] text-text-3">&quot;vs cost&quot; compares today&apos;s value with the reported purchase cost, where the holder discloses it.</p>
    </div>
  );
}
