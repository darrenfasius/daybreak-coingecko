"use client";

import { motion, useReducedMotion } from "motion/react";
import { tokens } from "@/lib/design/tokens";
import { formatAgo, formatUsd } from "@/lib/format";
import type { LiquiditySummary, LockedSupplySummary, TraderSummary, WhaleSummary } from "@/lib/market/activity";

const TONE_TEXT = { up: "text-up", down: "text-down", neutral: "text-text" } as const;

/** A bar that grows from the left the first time it scrolls into view. */
function Grow({ pct, color, delay = 0, className = "h-2" }: { pct: number; color: string; delay?: number; className?: string }) {
  const reduce = useReducedMotion();
  return (
    <div className={`overflow-hidden rounded-full bg-surface-3 ${className}`}>
      <motion.div
        className="h-full origin-left rounded-full"
        style={{ width: `${Math.max(0, Math.min(100, pct))}%`, background: color }}
        initial={reduce ? false : { scaleX: 0 }}
        whileInView={{ scaleX: 1 }}
        viewport={{ once: true }}
        transition={{ duration: 0.6, delay, ease: tokens.easeOut }}
      />
    </div>
  );
}

export function WhalesView({ w, now }: { w: WhaleSummary; now: number }) {
  const total = w.buys.usd + w.sells.usd;
  const buyPct = total > 0 ? (w.buys.usd / total) * 100 : 50;
  return (
    <div className="space-y-5">
      <p className={`text-sm leading-relaxed ${TONE_TEXT[w.tone]}`}>{w.text}</p>
      <div>
        <div className="flex h-3 overflow-hidden rounded-full bg-surface-3">
          <div className="h-full bg-up" style={{ width: `${buyPct}%` }} />
          <div className="h-full bg-down" style={{ width: `${100 - buyPct}%` }} />
        </div>
        <div className="mt-2 flex justify-between text-xs">
          <span className="text-up">
            Bought <span className="num">{formatUsd(w.buys.usd)}</span> <span className="text-text-3">· {w.buys.count} trades</span>
          </span>
          <span className="text-down">
            Sold <span className="num">{formatUsd(w.sells.usd)}</span> <span className="text-text-3">· {w.sells.count} trades</span>
          </span>
        </div>
      </div>
      <div>
        <p className="mb-2 text-[11px] text-text-3">Largest trades</p>
        <ul className="divide-y divide-line">
          {w.biggest.map((t) => (
            <li key={t.tx} className="flex items-center gap-3 py-2 text-sm">
              <span className={`w-11 shrink-0 rounded-md px-1.5 py-0.5 text-center text-[10px] font-medium uppercase tracking-wide ${t.kind === "buy" ? "bg-up-soft text-up" : "bg-down-soft text-down"}`}>
                {t.kind}
              </span>
              <span className="num w-20 shrink-0 text-text">{formatUsd(t.usd)}</span>
              <span className="min-w-0 flex-1 truncate text-xs text-text-3">
                {t.wallet && <span className="num">{t.wallet}</span>}
                {t.dex && ` · ${t.dex}`}
              </span>
              <span className="shrink-0 text-[11px] text-text-3">{formatAgo(t.at, now)}</span>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export function TradersView({ t, symbol }: { t: TraderSummary; symbol: string }) {
  const max = Math.max(...t.rows.map((r) => r.profit), 1);
  return (
    <div className="space-y-5">
      <p className={`text-sm leading-relaxed ${TONE_TEXT[t.tone]}`}>{t.text}</p>
      <ol className="space-y-3">
        {t.rows.map((r, i) => (
          <li key={`${r.who}-${i}`} className="text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-text-2">
                <span className="num text-text-3">#{i + 1}</span>{" "}
                {r.url ? (
                  <a href={r.url} target="_blank" rel="noopener noreferrer" className="num underline decoration-line-strong underline-offset-2 hover:text-text">
                    {r.who}
                  </a>
                ) : (
                  <span className="num">{r.who}</span>
                )}
                {r.holding !== null && <span className="ml-2 rounded bg-surface-3 px-1 text-[10px] text-text-3">still holds {symbol}</span>}
              </span>
              <span className="num shrink-0 text-up">+{formatUsd(r.profit)}</span>
            </div>
            <Grow pct={(r.profit / max) * 100} color={tokens.up} delay={i * 0.05} className="mt-1.5 h-1" />
            {r.sold !== null && (
              <p className="num mt-1 text-[11px] text-text-3">
                {r.bought ? `bought ${formatUsd(r.bought)}` : "no recorded buys"}, sold {formatUsd(r.sold)}
              </p>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

const LEVEL = { deep: { cls: "bg-up-soft text-up", label: "Deep" }, moderate: { cls: "bg-surface-3 text-text-2", label: "Moderate" }, thin: { cls: "bg-warn-soft text-warn", label: "Thin" }, "very thin": { cls: "bg-down-soft text-down", label: "Very thin" } } as const;

export function LiquidityView({ l }: { l: LiquiditySummary }) {
  const max = Math.max(...l.top.map((p) => p.liquidity), 1);
  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-x-6 gap-y-2">
        <div>
          <p className="text-[11px] text-text-3">Available to trade on-chain</p>
          <p className="num text-2xl tracking-tight">{formatUsd(l.total)}</p>
        </div>
        <span className={`mb-1 rounded-md px-2 py-0.5 text-xs font-medium ${LEVEL[l.level].cls}`}>{LEVEL[l.level].label}</span>
        {l.ofMarketCap !== null && <p className="num mb-1 text-xs text-text-3">{(l.ofMarketCap * 100).toFixed(2)}% of market cap</p>}
      </div>
      <p className="text-sm leading-relaxed text-text-2">{l.text}</p>
      <ul className="space-y-3">
        {l.top.map((p, i) => (
          <li key={`${p.name}-${i}`} className="text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <span className="min-w-0 truncate text-text">
                {p.name} {p.dex && <span className="text-xs text-text-3">· {p.dex}</span>}
              </span>
              <span className="num shrink-0 text-text">{formatUsd(p.liquidity)}</span>
            </div>
            <Grow pct={(p.liquidity / max) * 100} color={tokens.accent} delay={i * 0.05} className="mt-1.5 h-1.5" />
            {p.volume24h !== null && <p className="num mt-1 text-[11px] text-text-3">{formatUsd(p.volume24h)} traded in 24h</p>}
          </li>
        ))}
      </ul>
    </div>
  );
}

const GROUP_COLORS = ["#f5b544", "#ff8a4c", "#e86a8a", "#b98cff", "#7aa7ff", "#6c7685"];

export function LockedSupplyView({ s, symbol }: { s: LockedSupplySummary; symbol: string }) {
  const circ = s.circulatingPct;
  const other = Math.max(0, 100 - (circ ?? 0) - s.lockedPct);
  return (
    <div className="space-y-5">
      <p className="text-sm leading-relaxed text-text-2">{s.text}</p>
      <div>
        <div className="flex h-3 overflow-hidden rounded-full bg-surface-3" role="img" aria-label={`Where all ${symbol} sits`}>
          {circ !== null && <div className="h-full bg-accent" style={{ width: `${circ}%` }} title={`Circulating: ${circ.toFixed(1)}%`} />}
          {s.groups.map((g, i) => (
            <div key={g.label} className="h-full border-l border-bg" style={{ width: `${g.pct}%`, background: GROUP_COLORS[i % GROUP_COLORS.length] }} title={`${g.label}: ${g.pct.toFixed(1)}%`} />
          ))}
        </div>
        <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-xs sm:grid-cols-2">
          {circ !== null && (
            <li className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-text-2">
                <span className="size-2 rounded-sm bg-accent" /> Circulating
              </span>
              <span className="num text-text">{circ.toFixed(1)}%</span>
            </li>
          )}
          {s.groups.map((g, i) => (
            <li key={g.label} className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2 text-text-2">
                <span className="size-2 shrink-0 rounded-sm" style={{ background: GROUP_COLORS[i % GROUP_COLORS.length] }} />
                <span className="truncate">{g.label}</span>
              </span>
              <span className="num text-text">{g.pct.toFixed(1)}%</span>
            </li>
          ))}
          {circ !== null && other >= 0.5 && (
            <li className="flex items-center justify-between gap-2">
              <span className="flex items-center gap-2 text-text-2">
                <span className="size-2 rounded-sm bg-surface-3" /> Other, not labelled
              </span>
              <span className="num text-text">{other.toFixed(1)}%</span>
            </li>
          )}
        </ul>
      </div>
      {s.flagged > 0 && <p className="text-[11px] text-text-3">{s.flagged} wallet{s.flagged === 1 ? "" : "s"} CoinGecko flagged as unusual left out.</p>}
    </div>
  );
}
