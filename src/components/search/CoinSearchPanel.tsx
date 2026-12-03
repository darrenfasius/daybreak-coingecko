"use client";

import { motion, useReducedMotion } from "motion/react";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import type { SearchHit } from "@/app/api/search/route";
import { tokens } from "@/lib/design/tokens";
import { formatPrice } from "@/lib/format";
import { CoinIcon } from "../ui/CoinIcon";
import { Delta } from "../ui/Delta";

type Result = { status: "loading"; hits?: SearchHit[] } | { status: "done"; mode: "search" | "trending"; hits: SearchHit[] } | { status: "error"; message: string };

/** Fetches /api/search for `q` (trending when empty), debounced; a newer query aborts the older request. */
function useCoinSearch(q: string): Result {
  const term = q.trim();
  const [result, setResult] = useState<{ term: string; r: Result } | null>(null);
  useEffect(() => {
    const ctrl = new AbortController();
    const t = setTimeout(
      async () => {
        try {
          const r = await fetch(`/api/search?q=${encodeURIComponent(term)}`, { signal: ctrl.signal });
          const body = (await r.json()) as { coins?: SearchHit[]; mode?: "search" | "trending"; error?: string };
          if (!r.ok) throw new Error(body.error ?? "Search failed");
          setResult({ term, r: { status: "done", mode: body.mode ?? "search", hits: body.coins ?? [] } });
        } catch (e) {
          if (!ctrl.signal.aborted) setResult({ term, r: { status: "error", message: (e as Error).message } });
        }
      },
      term ? 220 : 0,
    );
    return () => {
      clearTimeout(t);
      ctrl.abort();
    };
  }, [term]);
  if (result && result.term === term) return result.r;
  // While a new search runs, keep showing the previous search's matches (not trending ones).
  const prev = result && result.term && term && result.r.status === "done" ? result.r.hits : undefined;
  return { status: "loading", hits: prev };
}

const SearchIcon = ({ size = 16 }: { size?: number }) => (
  <svg width={size} height={size} viewBox="0 0 16 16" fill="none" aria-hidden>
    <circle cx="7" cy="7" r="5" stroke="currentColor" strokeWidth="1.6" />
    <path d="m11 11 3.5 3.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
  </svg>
);

/**
 * Coin search: input plus results with logo, rank, price and 24h change.
 * Used in the header dialog and as the Today page widget.
 */
export function CoinSearchPanel({
  variant,
  autoFocus = false,
  onNavigate,
  onEscape,
  onSelect,
}: {
  variant: "dialog" | "widget";
  autoFocus?: boolean;
  onNavigate?: () => void;
  onEscape?: () => void;
  /** Replaces the default "open the coin page" action. */
  onSelect?: (h: SearchHit) => void;
}) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const result = useCoinSearch(q);
  const router = useRouter();
  const listId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const reduce = useReducedMotion();
  const hits = result.status === "error" ? [] : (result.hits ?? []);
  const searching = q.trim().length > 0;
  const activeIdx = Math.min(active, Math.max(hits.length - 1, 0));

  useEffect(() => {
    if (autoFocus) inputRef.current?.focus();
  }, [autoFocus]);

  const go = (h: SearchHit) => {
    if (onSelect) return onSelect(h);
    onNavigate?.();
    router.push(`/coin/${encodeURIComponent(h.id)}`);
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      if (q) setQ("");
      else onEscape?.();
    } else if (e.key === "ArrowDown" && hits.length) {
      e.preventDefault();
      setActive((activeIdx + 1) % hits.length);
    } else if (e.key === "ArrowUp" && hits.length) {
      e.preventDefault();
      setActive((activeIdx - 1 + hits.length) % hits.length);
    } else if (e.key === "Enter" && hits[activeIdx]) {
      e.preventDefault();
      go(hits[activeIdx]);
    }
  };

  const dialog = variant === "dialog";
  // The widget shows trending coins as compact chips until the user types.
  const chips = !dialog && !searching;

  return (
    <div className="flex min-h-0 flex-col">
      <div
        className={`flex items-center gap-3 text-text-3 transition-colors focus-within:text-text ${
          dialog ? "border-b border-line px-5" : "rounded-xl border border-line-strong bg-bg/60 px-4 focus-within:border-accent/60 focus-within:shadow-[0_0_0_4px_rgba(77,163,255,0.12)]"
        }`}
      >
        <SearchIcon size={dialog ? 18 : 16} />
        <input
          ref={inputRef}
          value={q}
          onChange={(e) => {
            setQ(e.target.value);
            setActive(0);
          }}
          onKeyDown={onKey}
          placeholder="Search any coin by name or ticker"
          className={`min-w-0 flex-1 bg-transparent text-text outline-none placeholder:text-text-3 focus-visible:outline-none ${dialog ? "h-14 text-base" : "h-12 text-[15px]"}`}
          role="combobox"
          aria-label="Search coins"
          aria-expanded={hits.length > 0 && !chips}
          aria-controls={listId}
          aria-activedescendant={hits[activeIdx] && !chips ? `${listId}-${activeIdx}` : undefined}
          maxLength={50}
          spellCheck={false}
          autoComplete="off"
        />
        {result.status === "loading" && searching && <span className="size-3.5 animate-spin rounded-full border-2 border-line-strong border-t-accent" aria-label="Searching" />}
        {dialog && (
          <kbd className="rounded-md border border-line bg-surface-2 px-1.5 py-0.5 text-[10px] text-text-3" aria-hidden>
            esc
          </kbd>
        )}
      </div>

      <div className={dialog ? "max-h-[min(60vh,440px)] overflow-y-auto p-2" : "pt-4"}>
        <p className="px-3 pb-2 text-[11px] font-medium uppercase tracking-[0.08em] text-text-3">
          {searching ? "Coins" : "Trending on CoinGecko"}
        </p>

        {result.status === "error" && <p className="px-3 py-6 text-sm text-down">{result.message}</p>}
        {result.status === "loading" && !hits.length && (
          <div className={chips ? "flex flex-wrap gap-2 px-1" : "space-y-1"}>
            {Array.from({ length: chips ? 6 : 4 }, (_, i) => (
              <div key={i} className={`skeleton ${chips ? "h-9 w-28 rounded-full" : "h-14 rounded-xl"}`} />
            ))}
          </div>
        )}
        {result.status === "done" && hits.length === 0 && (
          <p className="px-3 py-6 text-sm text-text-3">
            No coins match “<span className="text-text-2">{q.trim()}</span>”.
          </p>
        )}

        {chips && hits.length > 0 && (
          <div className="flex flex-wrap gap-2 px-1">
            {hits.map((h) => (
              <button
                key={h.id}
                type="button"
                onClick={() => go(h)}
                className="inline-flex items-center gap-2 rounded-full border border-line bg-surface-2/60 py-1 pl-1 pr-3 text-sm text-text transition-colors hover:border-line-strong hover:bg-surface-3"
              >
                <CoinIcon src={h.thumb} symbol={h.symbol} size={24} />
                <span className="font-medium">{h.symbol}</span>
                {h.change24h !== null && <Delta pct={h.change24h} className="!px-1 !text-[11px]" />}
              </button>
            ))}
          </div>
        )}

        {!chips && hits.length > 0 && (
          <ul key={searching ? "search" : "trending"} id={listId} role="listbox" aria-label="Coins" className="space-y-0.5">
              {hits.map((h, i) => {
                const on = i === activeIdx;
                return (
                  <motion.li
                    key={h.id}
                    id={`${listId}-${i}`}
                    role="option"
                    aria-selected={on}
                    onMouseMove={() => active !== i && setActive(i)}
                    onClick={() => go(h)}
                    initial={reduce ? false : { opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: i * 0.025, ease: tokens.easeOut }}
                    className={`relative flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition-colors ${on ? "bg-white/[0.07]" : ""}`}
                  >
                    {on && <span className="absolute inset-y-2.5 left-0 w-0.5 rounded-full bg-accent" aria-hidden />}
                    <CoinIcon src={h.thumb} symbol={h.symbol} size={32} />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-text">{h.name}</p>
                      <p className="flex items-center gap-1.5 text-[11px] text-text-3">
                        <span className="num">{h.symbol}</span>
                        {h.rank && (
                          <>
                            <span aria-hidden>·</span>
                            <span className="num">#{h.rank}</span>
                          </>
                        )}
                      </p>
                    </div>
                    <div className="flex flex-col items-end gap-0.5">
                      {h.price !== null && <span className="num text-sm text-text">{formatPrice(h.price)}</span>}
                      {h.change24h !== null && <Delta pct={h.change24h} />}
                    </div>
                    <svg width="14" height="14" viewBox="0 0 16 16" fill="none" aria-hidden className={`hidden shrink-0 transition-opacity sm:block ${on ? "text-text-2 opacity-100" : "opacity-0"}`}>
                      <path d="M6 3.5 10.5 8 6 12.5" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  </motion.li>
                );
              })}
          </ul>
        )}
      </div>

      {dialog && (
        <div className="flex items-center justify-between border-t border-line px-5 py-2.5 text-[11px] text-text-3">
          <span className="hidden items-center gap-3 sm:flex">
            <span>
              <kbd className="rounded border border-line px-1">↑</kbd> <kbd className="rounded border border-line px-1">↓</kbd> to move
            </span>
            <span>
              <kbd className="rounded border border-line px-1">↵</kbd> to open
            </span>
          </span>
          <span>Data: CoinGecko API</span>
        </div>
      )}
    </div>
  );
}
