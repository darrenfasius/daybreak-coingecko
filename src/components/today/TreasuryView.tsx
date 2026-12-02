"use client";

import { useState } from "react";
import { formatAgo, formatUsd } from "@/lib/format";
import type { Treasury, TreasuryHolder } from "@/lib/market/data/sections";
import { DeltaText } from "../ui/Delta";

const fmtCoins = (n: number) => Math.abs(n).toLocaleString("en-US", { maximumFractionDigits: 0 });

export function TreasuryView({ treasuries, now }: { treasuries: Treasury[]; now: number }) {
  const [coin, setCoin] = useState(treasuries[0]?.coin);
  const t = treasuries.find((x) => x.coin === coin) ?? treasuries[0];
  if (!t) return null;
  const maxValue = Math.max(...t.companies.map((c) => c.valueUsd), 1);
  const a = t.activity;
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

      <div className="flex flex-wrap items-center gap-2 text-xs">
        <span className="text-text-3">Top 8 holders, last 30 days:</span>
        <span className="rounded-md bg-up-soft px-2 py-0.5 text-up">{a.added} added</span>
        <span className="rounded-md bg-down-soft px-2 py-0.5 text-down">{a.reduced} reduced</span>
        <span className="rounded-md bg-surface-3 px-2 py-0.5 text-text-2">{a.unchanged} no change</span>
        <span className={`num ${a.netAdded > 0 ? "text-up" : a.netAdded < 0 ? "text-down" : "text-text-2"}`}>
          net {a.netAdded > 0 ? "+" : a.netAdded < 0 ? "-" : ""}
          {fmtCoins(a.netAdded)} {t.symbol}
        </span>
      </div>

      <div className="-mx-1 overflow-x-auto">
        <table className="w-full min-w-[560px] text-sm">
          <thead>
            <tr className="text-left text-[11px] text-text-3">
              <th className="px-1 pb-2 font-normal">Holder</th>
              <th className="px-1 pb-2 text-right font-normal">Holdings</th>
              <th className="px-1 pb-2 font-normal" />
              <th className="px-1 pb-2 text-right font-normal">30 days</th>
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
                <td className="w-20 px-1 py-2">
                  <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
                    <div className="h-full rounded-full bg-accent/70" style={{ width: `${(c.valueUsd / maxValue) * 100}%` }} />
                  </div>
                </td>
                <td className="px-1 py-2 text-right">
                  <Change c={c} symbol={t.symbol} now={now} />
                </td>
                <td className="num px-1 py-2 text-right text-text">{formatUsd(c.valueUsd)}</td>
                <td className="px-1 py-2 text-right">{c.pnlPct !== null ? <DeltaText pct={c.pnlPct} /> : <span className="text-[11px] text-text-3">n/a</span>}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] leading-relaxed text-text-3">
        &quot;30 days&quot; sums each holder&apos;s disclosed buys and sells; click a change to open the filing. &quot;vs cost&quot; compares today&apos;s value
        with the reported purchase cost, where disclosed.
      </p>
    </div>
  );
}

function Change({ c, symbol, now }: { c: TreasuryHolder; symbol: string; now: number }) {
  const ch = c.change;
  if (!ch || ch.status === "unknown") return <span className="text-[11px] text-text-3">n/a</span>;
  const last = ch.last;
  const lastText = last ? `last ${last.change >= 0 ? "buy" : "sale"} ${formatAgo(last.date, now)}` : "";
  if (ch.status === "unchanged") {
    return (
      <span className="block leading-tight">
        <span className="text-[11px] text-text-2">No change</span>
        {last && <span className="block text-[10px] text-text-3">{lastText}</span>}
      </span>
    );
  }
  const body = (
    <>
      <span className={`num text-[13px] ${ch.net > 0 ? "text-up" : "text-down"}`}>
        {ch.net > 0 ? "+" : "-"}
        {fmtCoins(ch.net)} <span className="text-[10px]">{symbol}</span>
      </span>
      {last && <span className="block text-[10px] text-text-3">{lastText}</span>}
    </>
  );
  return last?.sourceUrl ? (
    <a href={last.sourceUrl} target="_blank" rel="noopener noreferrer" className="block leading-tight hover:underline" title="Open the filing">
      {body}
    </a>
  ) : (
    <span className="block leading-tight">{body}</span>
  );
}
