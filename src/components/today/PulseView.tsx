"use client";

import { motion, useReducedMotion } from "motion/react";
import { tokens } from "@/lib/design/tokens";
import { formatPrice } from "@/lib/format";
import type { PulseItem } from "@/lib/market/data/overview";
import { Sparkline } from "../charts/Sparkline";
import { CoinIcon } from "../ui/CoinIcon";
import { CoinLink } from "../ui/CoinLink";
import { Delta, DeltaText } from "../ui/Delta";

export function PulseView({ items }: { items: PulseItem[] }) {
  const reduce = useReducedMotion();
  return (
    <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
      {items.map((c, i) => (
        <motion.li
          key={c.id}
          className="card relative flex min-w-0 flex-col gap-3 p-4 transition-colors hover:border-line-strong"
          initial={reduce ? false : { opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6, delay: 0.1 + i * 0.07, ease: tokens.easeOut }}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="flex min-w-0 items-center gap-2">
              <CoinIcon src={c.image} symbol={c.symbol} size={20} />
              <CoinLink id={c.id} stretch className="truncate text-sm text-text-2">
                {c.name}
              </CoinLink>
            </span>
            <Delta pct={c.change24h} />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
            <span className="num truncate text-lg tracking-tight text-text sm:text-xl">{formatPrice(c.price)}</span>
            <Sparkline values={c.sparkline} width={88} height={30} />
          </div>
          <p className="text-[11px] text-text-3">
            7 days <DeltaText pct={c.change7d} className="text-[11px]" />
          </p>
        </motion.li>
      ))}
    </ul>
  );
}
