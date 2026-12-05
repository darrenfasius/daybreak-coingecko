"use client";

import { useState } from "react";
import { formatUsd } from "@/lib/format";
import { dexName } from "@/lib/market/activity";
import type { ScreenedToken, ScreenList, SolanaScreen } from "@/lib/market/data/solana-screen";
import { SHARE_IGNORE_ATTR } from "@/lib/share/attrs";
import { CoinIcon } from "../ui/CoinIcon";
import { CoinLink } from "../ui/CoinLink";
import { CheckRow, VerdictPill } from "../ui/Safety";
import { SharePart } from "../ui/SharePart";

type ListId = "fresh" | "trending";

const LISTS: { id: ListId; label: string; part: string; about: string }[] = [
  {
    id: "fresh",
    label: "New today",
    part: "New Solana tokens, screened",
    about: "Pools created in the last 24 hours with at least $10k of liquidity and $100k traded, busiest first.",
  },
  {
    id: "trending",
    label: "Trending",
    part: "Trending Solana tokens, screened",
    about: "CoinGecko's trending Solana pools over the last 24 hours, one row per token.",
  },
];

function age(hours: number | null): string | null {
  if (hours === null) return null;
  if (hours < 1) return "under 1 hour old";
  if (hours < 48) return `${Math.round(hours)} ${Math.round(hours) === 1 ? "hour" : "hours"} old`;
  return `${Math.round(hours / 24)} days old`;
}

export function SolanaScreenView({ screen }: { screen: SolanaScreen }) {
  const [chosen, setChosen] = useState<ListId>(screen.fresh ? "fresh" : "trending");
  const list: ScreenList | null = screen[chosen];
  const meta = LISTS.find((l) => l.id === chosen)!;
  return (
    <div className="space-y-4">
      <div className="segmented" role="group" aria-label="Token list">
        {LISTS.map((l) => (
          <button key={l.id} type="button" aria-pressed={chosen === l.id} disabled={!screen[l.id]} onClick={() => setChosen(l.id)}>
            {l.label}
          </button>
        ))}
      </div>
      {list && list.tokens.length > 0 ? (
        <SharePart label={meta.part}>
          <p className="text-[15px] leading-snug font-medium text-text">{list.summary}</p>
          <p className="mt-1 text-xs text-text-3">{meta.about}</p>
          <ul className="mt-4 grid gap-3 lg:grid-cols-2">
            {list.tokens.map((t) => (
              <Row key={t.address} t={t} />
            ))}
          </ul>
          {list.unchecked > 0 && (
            <p className="mt-3 text-[11px] text-text-3">
              {list.unchecked} more {list.unchecked === 1 ? "token was" : "tokens were"} left out because CoinGecko had no token data to check.
            </p>
          )}
        </SharePart>
      ) : (
        <p className="rounded-xl border border-line bg-bg/40 px-4 py-5 text-sm text-text-2">No tokens to screen in this list right now.</p>
      )}
      <p className="text-[11px] leading-relaxed text-text-3">
        Each token is checked for a honeypot flag, mint and freeze authority, a copied ticker, how much the creator holds, how many wallets hold it, how concentrated it is, its liquidity
        and its GeckoTerminal trust score. Red flags mean at least one serious warning sign; caution means something worth checking. A pass is not a recommendation to buy.
      </p>
    </div>
  );
}

function Row({ t }: { t: ScreenedToken }) {
  const facts = [age(t.ageHours), t.liquidityUsd !== null ? `${formatUsd(t.liquidityUsd)} liquidity` : null, t.volume24hUsd !== null ? `${formatUsd(t.volume24hUsd)} traded 24h` : null].filter(Boolean);
  return (
    <li className="flex flex-col gap-3 rounded-xl border border-line bg-bg/40 p-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          {t.coingeckoId ? (
            <CoinLink id={t.coingeckoId} className="shrink-0 rounded-full" decorative>
              <CoinIcon src={t.image} symbol={t.symbol} size={28} />
            </CoinLink>
          ) : t.poolUrl ? (
            <a href={t.poolUrl} target="_blank" rel="noopener noreferrer" tabIndex={-1} aria-hidden className="shrink-0 rounded-full">
              <CoinIcon src={t.image} symbol={t.symbol} size={28} />
            </a>
          ) : (
            <CoinIcon src={t.image} symbol={t.symbol} size={28} />
          )}
          <div className="min-w-0">
            <p className="truncate text-sm font-medium text-text">
              {t.coingeckoId ? <CoinLink id={t.coingeckoId}>{t.symbol}</CoinLink> : t.symbol}
              <span className="ml-1.5 font-normal text-text-3">{t.name.toLowerCase() !== t.symbol.toLowerCase() ? t.name : ""}</span>
            </p>
            <p className="truncate text-[11px] text-text-3">
              <span className="num" title={t.address}>
                {t.address.slice(0, 4)}…{t.address.slice(-4)}
              </span>
              {t.dex ? ` · ${dexName(t.dex)}` : ""}
              {t.poolUrl && (
                <>
                  {" · "}
                  <a href={t.poolUrl} target="_blank" rel="noopener noreferrer" className="underline decoration-line-strong underline-offset-2 hover:text-text-2">
                    Pool
                  </a>
                </>
              )}
            </p>
          </div>
        </div>
        <VerdictPill verdict={t.verdict} />
      </div>
      <p className="num text-[11px] text-text-2">{facts.join(" · ")}</p>
      <ul className="space-y-1.5">
        {t.headline.map((c) => (
          <CheckRow key={c.id} check={c} compact />
        ))}
      </ul>
      {t.checks.length > t.headline.length && (
        <details className="group text-xs">
          <summary className="flex cursor-pointer list-none items-center gap-1 text-text-3 hover:text-text-2 [&::-webkit-details-marker]:hidden">
            All {t.checks.length} checks
            <span {...{ [SHARE_IGNORE_ATTR]: "" }} aria-hidden className="inline-block transition-transform group-open:rotate-90">
              ›
            </span>
          </summary>
          <ul className="mt-2 space-y-1.5">
            {t.checks
              .filter((c) => !t.headline.some((h) => h.id === c.id))
              .map((c) => (
                <CheckRow key={c.id} check={c} compact />
              ))}
          </ul>
        </details>
      )}
    </li>
  );
}
