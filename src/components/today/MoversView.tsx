"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import type { MoverRow } from "@/lib/coingecko/market";
import { tokens } from "@/lib/design/tokens";
import { formatPrice, formatUsd } from "@/lib/format";
import type { Movers } from "@/lib/market/data/sections";
import type { Period } from "@/lib/market/series";
import { CoinLink } from "../ui/CoinLink";
import { CoinIcon } from "../ui/CoinIcon";
import { Delta } from "../ui/Delta";
import { PeriodSwitch } from "../ui/PeriodSwitch";

export function MoversView({ movers }: { movers: Movers }) {
  const [period, setPeriod] = useState<Period>("1D");
  return (
    <div>
      <div className="mb-4 flex items-center justify-between gap-3">
        <p className="text-xs text-text-3">
          Top 1,000 coins, at least $1M traded in 24h
          {movers[period].hidden > 0 && (
            <span title="CoinGecko has too few price points for these coins, so their % change isn't reliable">
              {" "}· {movers[period].hidden} hidden for incomplete price data
            </span>
          )}
        </p>
        <PeriodSwitch value={period} onChange={setPeriod} />
      </div>
      <div className="grid gap-6 sm:grid-cols-2 [&>*]:min-w-0">
        <List title="Biggest gains" rows={movers[period].gainers} k={`g-${period}`} />
        <List title="Biggest drops" rows={movers[period].losers} k={`l-${period}`} />
      </div>
    </div>
  );
}

function List({ title, rows, k }: { title: string; rows: MoverRow[]; k: string }) {
  const reduce = useReducedMotion();
  return (
    <div>
      <p className="mb-2 text-[11px] text-text-3">{title}</p>
      <AnimatePresence mode="wait">
        <motion.ol key={k} className="divide-y divide-line" initial={reduce ? false : { opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
          {rows.slice(0, 6).map((r, i) => (
            <motion.li
              key={r.id}
              className="relative flex items-center gap-3 py-2 text-sm"
              initial={reduce ? false : { opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: i * 0.03, duration: 0.35, ease: tokens.easeOut }}
            >
              <CoinIcon src={r.image} symbol={r.symbol} size={22} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-text">
                  <CoinLink id={r.id} stretch>
                    {r.name} <span className="text-text-3">{r.symbol.toUpperCase()}</span>
                  </CoinLink>
                </p>
                <p className="num text-[11px] text-text-3">
                  {formatPrice(r.price)} · vol {formatUsd(r.volume24h ?? NaN)}
                </p>
              </div>
              <Delta pct={r.changePct} />
            </motion.li>
          ))}
          {rows.length === 0 && <li className="py-3 text-sm text-text-3">No coins met the volume filter.</li>}
        </motion.ol>
      </AnimatePresence>
    </div>
  );
}
