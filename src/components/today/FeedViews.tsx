"use client";

import { useState } from "react";
import { formatAgo, formatPrice, formatUsd } from "@/lib/format";
import type { InsightItem, NewCoin, NewsItem } from "@/lib/market/data/sections";
import { CoinLink } from "../ui/CoinLink";
import { CoinIcon } from "../ui/CoinIcon";
import { Delta, DeltaText } from "../ui/Delta";

export function InsightsView({ items, now }: { items: InsightItem[]; now: number }) {
  return (
    <ul className="divide-y divide-line">
      {items.slice(0, 4).map((it) => (
        <li key={it.title} className="py-3 first:pt-0 last:pb-0">
          <div className="flex items-start justify-between gap-3">
            <p className="text-sm font-medium leading-snug text-text">{it.title}</p>
            <span className="shrink-0 text-[11px] text-text-3">{formatAgo(it.postedAt, now)}</span>
          </div>
          <p className="mt-1 line-clamp-3 text-[13px] leading-relaxed text-text-2">{it.description}</p>
          {it.coins.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-1.5">
              {it.coins.slice(0, 4).map((c) => (
                <span key={c.id} className="relative inline-flex items-center gap-1.5 rounded-md border border-line bg-bg/40 px-1.5 py-0.5 text-[11px] text-text-2 hover:border-line-strong">
                  <CoinIcon src={c.image} symbol={c.symbol} size={14} />
                  <CoinLink id={c.id} stretch>
                    {c.symbol}
                  </CoinLink>
                  <DeltaText pct={c.change24h} />
                </span>
              ))}
            </div>
          )}
        </li>
      ))}
    </ul>
  );
}

export function NewsView({ items, now }: { items: NewsItem[]; now: number }) {
  return (
    <ul className="grid gap-x-6 gap-y-4 sm:grid-cols-2 lg:grid-cols-3">
      {items.slice(0, 9).map((n, i) => (
        // Feeds occasionally repeat an article URL, so the index keeps keys unique.
        <li key={`${n.url}#${i}`}>
          <a href={n.url} target="_blank" rel="noopener noreferrer" className="group flex gap-3 rounded-lg">
            <NewsThumb src={n.image} />
            <div className="min-w-0">
              <p className="line-clamp-2 text-sm leading-snug text-text transition-colors group-hover:text-accent">{n.title}</p>
              <p className="mt-1 text-[11px] text-text-3">
                {n.source ?? "News"} · {formatAgo(n.postedAt, now)}
              </p>
            </div>
          </a>
        </li>
      ))}
    </ul>
  );
}

function NewsThumb({ src }: { src: string | null }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) return <div className="h-12 w-16 shrink-0 rounded-md bg-surface-3" aria-hidden />;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- remote news thumbnails
    <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} className="h-12 w-16 shrink-0 rounded-md bg-surface-3 object-cover" />
  );
}

export function NewListingsView({ coins, now }: { coins: NewCoin[]; now: number }) {
  return (
    <ul className="divide-y divide-line">
      {coins.slice(0, 8).map((c) => (
        <li key={c.id} className="relative flex items-center gap-3 py-2 text-sm">
          <CoinIcon src={c.image} symbol={c.symbol} size={24} />
          <div className="min-w-0 flex-1">
            <p className="truncate text-text">
              <CoinLink id={c.id} stretch>
                {c.name} <span className="text-text-3">{c.symbol}</span>
              </CoinLink>
            </p>
            <p className="num text-[11px] text-text-3">
              Listed {formatAgo(c.listedAt, now)} · vol {formatUsd(c.volume24h)}
              {c.marketCap ? ` · cap ${formatUsd(c.marketCap)}` : ""}
            </p>
          </div>
          <div className="text-right">
            <p className="num text-text">{formatPrice(c.price)}</p>
            {c.change24h !== null ? <Delta pct={c.change24h} /> : <span className="text-[11px] text-text-3" title="Not trading for 24 hours yet">first day</span>}
          </div>
        </li>
      ))}
    </ul>
  );
}
