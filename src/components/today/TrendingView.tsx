"use client";

import type { Trending } from "@/lib/market/data/sections";
import { CoinLink } from "../ui/CoinLink";
import { CoinIcon } from "../ui/CoinIcon";
import { DeltaText } from "../ui/Delta";

/** What people are looking up on CoinGecko right now: most-searched coins and sectors. */
export function TrendingView({ trending }: { trending: Trending }) {
  return (
    <div className="space-y-6">
      <ol className="space-y-2">
        {trending.coins.slice(0, 7).map((c, i) => (
          <li key={c.id} className="relative flex items-center gap-3 text-sm">
            <span className="num w-4 text-text-3">{i + 1}</span>
            <CoinIcon src={c.image} symbol={c.symbol} size={20} />
            <span className="min-w-0 flex-1 truncate text-text">
              <CoinLink id={c.id} stretch>
                {c.name} <span className="text-text-3">{c.symbol}</span>
              </CoinLink>
            </span>
            <DeltaText pct={c.change24h} />
          </li>
        ))}
      </ol>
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
  );
}
