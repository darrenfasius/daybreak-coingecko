"use client";

import { motion, useReducedMotion } from "motion/react";
import { tokens } from "@/lib/design/tokens";
import { formatPct, formatPrice, formatTimeUtc, formatUsd } from "@/lib/format";
import { HOLDER_KIND_LABEL, concentrationRead, sharedWords, significantShared, type HolderKind } from "@/lib/market/coin";
import type { CoinPage } from "@/lib/market/data/coin";
import { PERIODS } from "@/lib/market/series";
import { AreaChart } from "../charts/AreaChart";
import { DeltaText } from "../ui/Delta";
import { SharePart } from "../ui/SharePart";

const shortAddr = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;

const KIND_STYLE: Record<HolderKind, string> = {
  exchange: "bg-accent-soft text-accent",
  pool: "bg-up-soft text-up",
  locked: "bg-warn-soft text-warn",
  other: "bg-surface-3 text-text-2",
};

function HolderTag({ kind, label }: { kind: HolderKind; label: string }) {
  return (
    <span title={`Label from CoinGecko: ${label}`} className={`inline-flex max-w-full min-w-0 items-center gap-1 rounded px-1.5 py-px text-[10px] leading-4 ${KIND_STYLE[kind]}`}>
      {kind !== "other" && <span className="shrink-0 font-medium">{HOLDER_KIND_LABEL[kind]}</span>}
      <span className="truncate opacity-80">{label}</span>
    </span>
  );
}
const fmtNum = (n: number | null) => (n === null ? "n/a" : n >= 1e9 ? `${(n / 1e9).toFixed(2)}B` : n >= 1e6 ? `${(n / 1e6).toFixed(2)}M` : n.toLocaleString("en-US", { maximumFractionDigits: 0 }));

export function StatsView({ c }: { c: CoinPage }) {
  const s = c.stats;
  const supplyCap = s.maxSupply ?? s.totalSupply;
  const circPct = supplyCap && s.circulating ? Math.min(1, s.circulating / supplyCap) : null;
  const rows: [string, React.ReactNode][] = [
    ["Fully diluted value", <span key="fdv" className="num">{s.fdv === null ? "n/a" : formatUsd(s.fdv)}</span>],
    [
      "All-time high",
      <span key="ath" className="num">
        {s.ath === null ? "n/a" : formatPrice(s.ath)}
        {s.athChangePct !== null && <span className="ml-1.5 text-text-3">({formatPct(s.athChangePct, { digits: 0 })})</span>}
        {s.athDate && <span className="block text-[10px] text-text-3">{formatTimeUtc(Date.parse(s.athDate), { time: false })} {new Date(s.athDate).getUTCFullYear()}</span>}
      </span>,
    ],
    ["Price, 7 days", <DeltaText key="7" pct={s.change["7d"]} />],
    ["Price, 30 days", <DeltaText key="30" pct={s.change["30d"]} />],
    ["Price, 1 year", <DeltaText key="1y" pct={s.change["1y"]} />],
  ];
  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 gap-x-6 gap-y-4">
        {rows.map(([k, v]) => (
          <div key={k}>
            <dt className="text-[11px] text-text-3">{k}</dt>
            <dd className="mt-0.5 text-sm text-text">{v}</dd>
          </div>
        ))}
      </dl>
      {circPct !== null && (
        <div>
          <div className="mb-1.5 flex justify-between text-[11px] text-text-3">
            <span>Circulating supply</span>
            <span className="num">
              {fmtNum(s.circulating)} of {fmtNum(supplyCap)} ({Math.round(circPct * 100)}%)
            </span>
          </div>
          <div className="h-1.5 overflow-hidden rounded-full bg-surface-3">
            <div className="h-full rounded-full bg-accent" style={{ width: `${circPct * 100}%` }} />
          </div>
        </div>
      )}
    </div>
  );
}

export function HoldersView({ c }: { c: CoinPage }) {
  const h = c.holders!;
  const reduce = useReducedMotion();
  const share = h.top10Share;
  const shared = significantShared(h.top10Shared);
  const labelled = h.top.filter((t) => t.kind).length;
  const sharedNote = shared
    ? `${Math.round(shared.share * 100)}% of it sits in ${sharedWords(shared.kinds)}, which hold coins for many people. Leaving those out, ownership is ${concentrationRead(Math.max(0, (share ?? 0) - shared.share))}.`
    : null;
  const labelNote = `Labels come from CoinGecko and cover ${labelled} of these ${h.top.length} wallets. An unlabelled wallet can still be an exchange, a pool or a team fund.`;
  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end gap-x-8 gap-y-3">
        <div>
          <p className="text-[11px] text-text-3">Wallets holding {c.symbol}</p>
          <p className="num text-2xl tracking-tight">{h.now === null ? "n/a" : h.now.toLocaleString("en-US")}</p>
        </div>
        <div className="flex gap-6 text-sm">
          <div>
            <p className="text-[11px] text-text-3">7 days</p>
            <DeltaText pct={h.change7dPct} />
          </div>
          <div>
            <p className="text-[11px] text-text-3">30 days</p>
            <DeltaText pct={h.change30dPct} />
          </div>
        </div>
      </div>
      {h.series.length > 1 && (
        <SharePart label={`Wallets holding ${c.symbol} · last 30 days · ${h.now === null ? "n/a" : h.now.toLocaleString("en-US")} now`}>
          <AreaChart
            series={h.series}
            height={140}
            formatValue={(v) => Math.round(v).toLocaleString("en-US")}
            formatTime={(t) => formatTimeUtc(t, { time: false })}
            ariaLabel={`Number of ${c.symbol} holders over 30 days`}
          />
        </SharePart>
      )}
      {share !== null && h.top.length > 0 && (
        <SharePart label={`Who owns ${c.symbol} · the 10 largest wallets hold ${Math.round(share * 100)}% of the supply`}>
          <div className="mb-1.5 flex justify-between text-[11px] text-text-3">
            <span>Supply held by the 10 largest wallets</span>
            <span className="num text-text">{Math.round(share * 100)}%</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-surface-3">
            <motion.div
              className="flex h-full origin-left"
              initial={reduce ? false : { scaleX: 0 }}
              whileInView={{ scaleX: 1 }}
              viewport={{ once: true }}
              transition={{ duration: 0.7, ease: tokens.easeOut }}
            >
              {h.top.map((t, i) => (
                <div
                  key={t.address}
                  title={`#${t.rank} ${shortAddr(t.address)}${t.label ? ` (${t.label})` : ""}: ${t.percentage.toFixed(2)}%`}
                  className="h-full shrink-0 border-r border-bg last:border-0"
                  style={{ width: `${t.percentage}%`, background: tokens.warn, opacity: 1 - i * 0.07 }}
                />
              ))}
            </motion.div>
          </div>
          <ol className="mt-3 grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
            {h.top.map((t) => (
              <li key={t.address} className="flex items-center justify-between gap-2 text-text-2">
                <span className="flex min-w-0 items-center gap-1.5">
                  <span className="num shrink-0 text-text-3">#{t.rank}</span>
                  <span className="num shrink-0">{shortAddr(t.address)}</span>
                  {t.kind && t.label && <HolderTag kind={t.kind} label={t.label} />}
                </span>
                <span className="num shrink-0 text-text">{t.percentage.toFixed(2)}%</span>
              </li>
            ))}
          </ol>
          {sharedNote && <p className="mt-3 text-xs leading-relaxed text-text-2">{sharedNote}</p>}
          <p className="mt-2 text-[11px] leading-relaxed text-text-3">{labelNote}</p>
        </SharePart>
      )}
    </div>
  );
}

export function VsBtcView({ c }: { c: CoinPage }) {
  const rows = PERIODS.filter((p) => c.vsBtc[p]).map((p) => ({ p, ...c.vsBtc[p]! }));
  const max = Math.max(...rows.flatMap((r) => [Math.abs(r.coin), Math.abs(r.btc)]), 0.1);
  const label = { "1D": "24 hours", "1W": "7 days", "1M": "30 days" } as const;
  const Bar = ({ v, color }: { v: number; color: string }) => (
    <span className="relative block h-2.5">
      <span className="absolute inset-y-[-2px] left-1/2 w-px bg-line-strong" />
      <span className="absolute inset-y-0 rounded-sm" style={{ background: color, width: `${Math.max((Math.abs(v) / max) * 50, 1)}%`, left: v >= 0 ? "50%" : undefined, right: v >= 0 ? undefined : "50%" }} />
    </span>
  );
  return (
    <div className="space-y-4">
      {rows.map((r) => (
        <div key={r.p} className="grid grid-cols-[4rem_1fr_6.5rem] items-center gap-x-3 gap-y-1.5 text-sm">
          <span className="row-span-2 text-xs text-text-3">{label[r.p]}</span>
          <Bar v={r.coin} color={tokens.accent} />
          <span className="num text-right text-xs text-text">
            {c.symbol} {formatPct(r.coin)}
          </span>
          <Bar v={r.btc} color="#f7931a" />
          <span className="num text-right text-xs text-text-2">BTC {formatPct(r.btc)}</span>
        </div>
      ))}
    </div>
  );
}
