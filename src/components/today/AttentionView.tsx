"use client";

import { motion, useReducedMotion } from "motion/react";
import { tokens } from "@/lib/design/tokens";
import type { FlowsResult } from "@/lib/market/flows";
import type { Trending } from "@/lib/market/data/sections";
import { CoinIcon } from "../ui/CoinIcon";
import { DeltaText } from "../ui/Delta";

/**
 * Narrative mindshare from two angles:
 *  - where traders' money is going: share of 24h trading volume by sector (stablecoins excluded)
 *  - what people are looking up: CoinGecko's most-searched coins and categories
 */
export function AttentionView({ flows, trending }: { flows: FlowsResult | null; trending: Trending | null }) {
  const reduce = useReducedMotion();
  const vol = (flows?.buckets ?? [])
    .filter((b) => b.volumeShare !== null && b.volumeShare > 0)
    .sort((a, b) => b.volumeShare! - a.volumeShare!);
  const max = vol[0]?.volumeShare ?? 1;
  return (
    <div className="grid gap-8">
      {vol.length > 0 && (
        <div>
          <p className="mb-3 text-[11px] text-text-3">Share of 24h trading volume</p>
          <ul className="space-y-2.5">
            {vol.map((b, i) => (
              <li key={b.id} className="text-sm">
                <div className="flex justify-between">
                  <span className="text-text-2">{b.label}</span>
                  <span className="num text-text">{(b.volumeShare! * 100).toFixed(1)}%</span>
                </div>
                <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-3">
                  <motion.div
                    className="h-full rounded-full"
                    style={{ background: tokens.accent, width: `${(b.volumeShare! / max) * 100}%`, transformOrigin: "left" }}
                    initial={reduce ? false : { scaleX: 0 }}
                    whileInView={{ scaleX: 1 }}
                    viewport={{ once: true }}
                    transition={{ duration: 0.7, delay: i * 0.04, ease: tokens.easeOut }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
      {trending && (
        <div className="space-y-6">
          <div>
            <p className="mb-3 text-[11px] text-text-3">Most searched on CoinGecko</p>
            <ol className="space-y-2">
              {trending.coins.slice(0, 7).map((c, i) => (
                <li key={c.id} className="flex items-center gap-3 text-sm">
                  <span className="num w-4 text-text-3">{i + 1}</span>
                  <CoinIcon src={c.image} symbol={c.symbol} size={20} />
                  <span className="min-w-0 flex-1 truncate text-text">
                    {c.name} <span className="text-text-3">{c.symbol}</span>
                  </span>
                  <DeltaText pct={c.change24h} />
                </li>
              ))}
            </ol>
          </div>
          <div>
            <p className="mb-2 text-[11px] text-text-3">Trending sectors</p>
            <div className="flex flex-wrap gap-1.5">
              {trending.categories.map((c) => (
                <span key={c.slug} className="inline-flex items-center gap-1.5 rounded-md border border-line bg-bg/40 px-2 py-1 text-xs text-text-2">
                  {c.name}
                  <DeltaText pct={c.change24h} className="text-[11px]" />
                </span>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
