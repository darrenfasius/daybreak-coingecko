"use client";

import { tokens } from "@/lib/design/tokens";
import { formatPct, formatPrice, formatSignedUsd, formatUsd } from "@/lib/format";
import type { TokenAddressLookup, WalletOverview } from "@/lib/market/data/wallet";
import { botText, roleText, type Holding } from "@/lib/market/wallet";
import { Sparkline } from "../charts/Sparkline";
import { SourceLink } from "../Attribution";
import { CoinLink } from "../ui/CoinLink";
import { CoinIcon } from "../ui/CoinIcon";
import { Delta, DeltaText } from "../ui/Delta";
import { ShareButtons } from "../ui/ShareButtons";

const COLORS = [tokens.accent, tokens.warn, "#b48cff", "#2fd5c8", "#ff8a5c", tokens.up];
const short = (a: string) => `${a.slice(0, 6)}…${a.slice(-4)}`;

export function WalletView({ data }: { data: WalletOverview }) {
  const v = data.view;
  const top = v.holdings.slice(0, 6);
  const otherShare = Math.max(0, 1 - top.reduce((s, h) => s + h.share, 0));
  return (
    <div className="space-y-6">
      <section className="card p-5 sm:p-6">
        <header className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="eyebrow">
              {data.kind === "solana" ? "Solana wallet" : "EVM wallet"} · <span className="num normal-case tracking-normal">{short(data.address)}</span>
            </p>
            <div className="mt-2 flex flex-wrap items-baseline gap-3">
              <span className="num text-4xl font-medium tracking-tight">{formatUsd(v.totalUsd)}</span>
              {v.change24hPct !== null && <Delta pct={v.change24hPct} size="md" />}
              <span className="num text-sm text-text-3">{formatSignedUsd(v.change24hUsd)} today</span>
            </div>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-2">{v.summary}</p>
          </div>
          <ShareButtons name="Wallet overview" />
        </header>

        {(data.role || data.bot) && (
          <div className="mt-5 space-y-2">
            {data.role && <AddressNote tag={ROLE_TAG[data.role.kind]} text={roleText(data.role)} />}
            {data.bot && <AddressNote tag="Bot-like" text={botText(data.bot)} />}
          </div>
        )}

        {top.length > 0 && (
          <div className="mt-6">
            <p className="mb-2 text-[11px] text-text-3">Allocation</p>
            <div className="flex h-3 overflow-hidden rounded-full bg-surface-3">
              {top.map((h, i) => (
                <div key={`${h.network}:${h.address}`} title={`${h.symbol} ${(h.share * 100).toFixed(1)}%`} style={{ width: `${h.share * 100}%`, background: COLORS[i % COLORS.length] }} />
              ))}
              {otherShare > 0.001 && <div title={`Other ${(otherShare * 100).toFixed(1)}%`} style={{ width: `${otherShare * 100}%`, background: tokens.lineStrong }} />}
            </div>
            <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-text-2">
              {top.map((h, i) => (
                <li key={`${h.network}:${h.address}`} className="flex items-center gap-1.5">
                  <span className="size-2 rounded-sm" style={{ background: COLORS[i % COLORS.length] }} />
                  {h.symbol} <span className="num text-text-3">{(h.share * 100).toFixed(1)}%</span>
                </li>
              ))}
              {otherShare > 0.001 && (
                <li className="flex items-center gap-1.5">
                  <span className="size-2 rounded-sm bg-line-strong" />
                  Other <span className="num text-text-3">{(otherShare * 100).toFixed(1)}%</span>
                </li>
              )}
            </ul>
          </div>
        )}
        <footer className="mt-5 flex justify-end">
          <SourceLink source="both" />
        </footer>
      </section>

      <section className="card p-5 sm:p-6">
        <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="eyebrow">Holdings</p>
            <h2 className="mt-1.5 text-lg font-medium">What this wallet holds</h2>
            <p className="mt-1 text-sm text-text-2">
              Holder trend = change in the number of wallets holding the token over 7 days. Rising holders often signal growing interest.
            </p>
          </div>
          <ShareButtons name="Wallet holdings" />
        </header>
        <div className="-mx-1 overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead>
              <tr className="text-left text-[11px] text-text-3">
                <th className="px-1 pb-2 font-normal">Token</th>
                <th className="px-1 pb-2 text-right font-normal">Value</th>
                <th className="px-1 pb-2 text-right font-normal">Price</th>
                <th className="px-1 pb-2 text-right font-normal">24h</th>
                <th className="px-1 pb-2 text-right font-normal">7 days</th>
                <th className="px-1 pb-2 text-right font-normal">Holders, 7d</th>
              </tr>
            </thead>
            <tbody>
              {v.holdings.slice(0, 25).map((h) => (
                <Row key={`${h.network}:${h.address}`} h={h} />
              ))}
            </tbody>
          </table>
        </div>
        {v.holdings.length > 25 && <p className="mt-2 text-[11px] text-text-3">Showing the 25 largest of {v.holdings.length} holdings.</p>}
        {v.hidden.length > 0 && (
          <details className="group mt-4 rounded-lg border border-line bg-bg/40 px-3 py-2.5" data-share-ignore>
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 text-xs text-text-2 [&::-webkit-details-marker]:hidden">
              <span>
                <span className="mr-2 rounded bg-down-soft px-1.5 py-0.5 text-[10px] font-medium text-down">Hidden</span>
                {v.hidden.length} token{v.hidden.length === 1 ? "" : "s"} that can&apos;t be sold, worth {formatUsd(v.hiddenUsd)} on paper, are left out of the total
              </span>
              <span className="text-text-3 transition-transform group-open:rotate-180" aria-hidden>
                ▾
              </span>
            </summary>
            <ul className="mt-3 divide-y divide-line">
              {v.hidden.map((h) => (
                <li key={`${h.network}:${h.address}`} className="flex flex-col gap-0.5 py-2 text-xs sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
                  <span className="min-w-0 shrink-0 text-text">
                    {h.symbol} <span className="text-text-3">{h.name}</span>
                    {h.network !== "solana" && <span className="ml-1.5 rounded bg-surface-3 px-1 text-[10px] text-text-3">{h.network}</span>}
                  </span>
                  <span className="text-text-3 sm:text-right">
                    <span className="num text-text-2">{formatUsd(h.valueUsd)}</span> · {h.reason}
                  </span>
                </li>
              ))}
            </ul>
          </details>
        )}
        <footer className="mt-5 flex justify-end">
          <SourceLink source="both" />
        </footer>
      </section>

      <PnlCard data={data} />
    </div>
  );
}

const ROLE_TAG = { exchange: "Exchange", pool: "Pool", locked: "Locked" } as const;

function AddressNote({ tag, text }: { tag: string; text: string }) {
  return (
    <p className="flex max-w-3xl items-start gap-2.5 rounded-lg border border-warn/30 bg-warn-soft px-3 py-2.5 text-sm leading-relaxed text-text-2">
      <span className="mt-0.5 shrink-0 rounded bg-warn/15 px-1.5 py-0.5 text-[10px] font-medium uppercase tracking-wide text-warn">{tag}</span>
      <span>{text}</span>
    </p>
  );
}

export function TokenAddressView({ data }: { data: TokenAddressLookup }) {
  const t = data.token;
  const external = `https://www.geckoterminal.com/${encodeURIComponent(t.network)}/tokens/${encodeURIComponent(t.address)}`;
  return (
    <section className="card p-5 sm:p-6" role="status">
      <p className="eyebrow">
        Token address · <span className="num normal-case tracking-normal">{short(data.address)}</span>
      </p>
      <h2 className="mt-2 text-xl font-medium tracking-[-0.01em]">
        This is the {t.name} ({t.symbol}) token, not a wallet
      </h2>
      <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-2">
        The address belongs to the {t.symbol} token contract on {t.network === "solana" ? "Solana" : t.network}. Anything it holds was sent to the contract, often by mistake, so
        Daybreak does not read it as someone&apos;s wallet. To see who holds {t.symbol}, open its page.
      </p>
      <div className="mt-4 flex flex-wrap gap-3 text-sm">
        {t.coingeckoId ? (
          <CoinLink id={t.coingeckoId} className="rounded-lg bg-accent px-3 py-2 font-medium text-bg hover:no-underline hover:opacity-90">
            Open the {t.symbol} page
          </CoinLink>
        ) : (
          <a href={external} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-accent px-3 py-2 font-medium text-bg hover:opacity-90">
            View {t.symbol} on GeckoTerminal
          </a>
        )}
      </div>
      <footer className="mt-5 flex justify-end">
        <SourceLink source="both" />
      </footer>
    </section>
  );
}

function Row({ h }: { h: Holding }) {
  return (
    <tr className="border-t border-line">
      <td className="px-1 py-2">
        <div className="flex items-center gap-2.5">
          {h.coingeckoId ? (
            <CoinLink id={h.coingeckoId} className="shrink-0 rounded-full" decorative>
              <CoinIcon src={h.image} symbol={h.symbol} size={24} />
            </CoinLink>
          ) : (
            <CoinIcon src={h.image} symbol={h.symbol} size={24} />
          )}
          <div className="min-w-0">
            <p className="truncate text-text">
              {h.coingeckoId ? (
                <CoinLink id={h.coingeckoId}>
                  {h.symbol} <span className="text-text-3">{h.name}</span>
                </CoinLink>
              ) : (
                <>
                  {h.symbol} <span className="text-text-3">{h.name}</span>
                </>
              )}
            </p>
            <p className="flex flex-wrap gap-1 text-[10px]">
              <span className="num text-text-3">{h.balance.toLocaleString("en-US", { maximumFractionDigits: h.balance >= 100 ? 0 : 4 })}</span>
              {h.network !== "solana" && <span className="rounded bg-surface-3 px-1 text-text-3">{h.network}</span>}
              {h.lowLiquidity && (
                <span className="rounded bg-warn-soft px-1 text-warn" title="Less than $10k of liquidity across its pools: the price is easy to move">
                  low liquidity
                </span>
              )}
              {!h.coingeckoId && <span className="rounded bg-surface-3 px-1 text-text-3">not listed on CoinGecko</span>}
            </p>
          </div>
        </div>
      </td>
      <td className="num px-1 py-2 text-right text-text">
        {formatUsd(h.valueUsd)}
        <span className="block text-[10px] text-text-3">{(h.share * 100).toFixed(1)}%</span>
      </td>
      <td className="num px-1 py-2 text-right text-text-2">{formatPrice(h.priceUsd)}</td>
      <td className="px-1 py-2 text-right">
        <DeltaText pct={h.change24hPct} />
      </td>
      <td className="px-1 py-2">
        <div className="flex items-center justify-end gap-2">
          {h.sparkline && h.sparkline.length > 1 && <Sparkline values={h.sparkline} width={64} height={20} />}
          <DeltaText pct={h.change7dPct ?? null} className="w-14 text-right" />
        </div>
      </td>
      <td className="px-1 py-2 text-right">
        {h.holdersChange7dPct === undefined || h.holdersChange7dPct === null ? (
          <span className="text-[11px] text-text-3">n/a</span>
        ) : (
          <span className={`num text-xs ${Math.abs(h.holdersChange7dPct) < 0.05 ? "text-text-2" : h.holdersChange7dPct > 0 ? "text-up" : "text-down"}`}>
            {Math.abs(h.holdersChange7dPct) < 0.05 ? "steady" : `${h.holdersChange7dPct > 0 ? "▲" : "▼"} ${formatPct(Math.abs(h.holdersChange7dPct), { signed: false, digits: 2 })}`}
          </span>
        )}
      </td>
    </tr>
  );
}

function PnlCard({ data }: { data: WalletOverview }) {
  const p = data.pnl;
  return (
    <section className="card p-5 sm:p-6">
      <header className="mb-4 flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="eyebrow">Profit &amp; loss</p>
          <h2 className="mt-1.5 text-lg font-medium">How this wallet&apos;s trades are doing</h2>
        </div>
        {p && <ShareButtons name="Wallet profit and loss" />}
      </header>
      {!p ? (
        <p className="text-sm text-text-2">
          {data.unavailable.includes("profit and loss")
            ? "Profit and loss isn't available for this wallet right now."
            : "No trades recorded for this wallet on CoinGecko, so there's no profit or loss to show. Holdings above still apply."}
        </p>
      ) : (
        <>
          <dl className="grid grid-cols-2 gap-4">
            <div>
              <dt className="text-[11px] text-text-3">Realized (sold)</dt>
              <dd className={`num text-2xl ${p.realizedUsd >= 0 ? "text-up" : "text-down"}`}>{formatSignedUsd(p.realizedUsd)}</dd>
            </div>
            <div>
              <dt className="text-[11px] text-text-3">Unrealized (still held)</dt>
              <dd className={`num text-2xl ${p.unrealizedUsd >= 0 ? "text-up" : "text-down"}`}>{formatSignedUsd(p.unrealizedUsd)}</dd>
            </div>
          </dl>
          {p.rows.length > 0 && (
            <ul className="mt-4 divide-y divide-line">
              {p.rows.map((r) => (
                <li key={r.key} className="flex items-center justify-between gap-3 py-2 text-sm">
                  <span className="text-text">
                    {r.symbol} <span className="text-text-3">{r.name}</span>
                  </span>
                  <span className="num text-right text-xs">
                    <span className={r.realizedUsd + r.unrealizedUsd >= 0 ? "text-up" : "text-down"}>{formatSignedUsd(r.realizedUsd + r.unrealizedUsd)}</span>
                    {r.buys !== null && (
                      <span className="block text-[10px] text-text-3">
                        {r.buys} buy{r.buys === 1 ? "" : "s"} · {r.sells ?? 0} sell{r.sells === 1 ? "" : "s"}
                      </span>
                    )}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
      <footer className="mt-5 flex justify-end">
        <SourceLink source="both" />
      </footer>
    </section>
  );
}
