import { formatPct, formatSignedUsd, formatUsd } from "../format";

/**
 * Wallet overview math. Pure: inputs are CoinGecko balances, PnL and coin market data,
 * already fetched. Today's change is the change in value from 24h price moves only
 * (it ignores tokens bought or sold during the day, which balances can't tell us).
 */

export interface HoldingInput {
  network: string;
  address: string;
  symbol: string;
  name: string;
  coingeckoId: string | null;
  balance: number;
  priceUsd: number;
  valueUsd: number;
  change24hPct: number | null;
  /** Liquidity across the token's pools; very low means the price is easy to move. */
  reserveUsd: number | null;
}

export interface Enrichment {
  image?: string | null;
  change7dPct?: number | null;
  sparkline?: number[];
  /** % change in holder count over the last 7 days (Solana tokens). */
  holdersChange7dPct?: number | null;
}

export interface Holding extends HoldingInput, Enrichment {
  share: number;
  change24hUsd: number | null;
  lowLiquidity: boolean;
}

export interface WalletView {
  totalUsd: number;
  change24hUsd: number;
  change24hPct: number | null;
  holdings: Holding[];
  hidden: HiddenHolding[];
  hiddenUsd: number;
  topShare: number;
  summary: string;
}

export interface HiddenHolding {
  network: string;
  address: string;
  symbol: string;
  name: string;
  valueUsd: number;
  reason: string;
}

export interface TokenSafety {
  isHoneypot?: "yes" | "no" | "unknown" | null;
  freezeAuthority?: "yes" | "no" | "unknown" | null;
}

export const holdingKey = (h: { network: string; address: string }) => `${h.network}:${h.address}`;

export function unsellableReason(h: HoldingInput, safety: TokenSafety | undefined, listedCoinBySymbol: ReadonlyMap<string, string>): string | null {
  if (h.coingeckoId) return null;
  if (safety?.isHoneypot === "yes") return "CoinGecko flags it as a honeypot: it can be bought but not sold.";
  const copied = listedCoinBySymbol.get(h.symbol.toUpperCase());
  if (copied) return `Uses the ${h.symbol} ticker of ${copied}, a different coin listed on CoinGecko.`;
  if (h.reserveUsd === null || !Number.isFinite(h.reserveUsd) || h.reserveUsd <= 0) return "No trading pool holds any money for it, so it can't be sold.";
  if (h.reserveUsd < 2 * h.valueUsd) return `Its pools hold only ${formatUsd(h.reserveUsd)}: selling this ${formatUsd(h.valueUsd)} stake would return less than half of it.`;
  if (safety?.freezeAuthority === "yes") return "Not listed on CoinGecko, and its issuer can freeze transfers, so selling may be blocked.";
  return null;
}

export const LOW_LIQUIDITY_USD = 10_000;

/** Value change implied by a % price move: value_now - value_now / (1 + pct). */
export function valueChangeFromPct(valueNow: number, pct: number | null): number | null {
  if (pct === null || !Number.isFinite(pct) || pct <= -100) return null;
  return valueNow - valueNow / (1 + pct / 100);
}

export function buildWalletView(inputs: HoldingInput[], enrich: Map<string, Enrichment> = new Map(), unsellable: ReadonlyMap<string, string> = new Map()): WalletView {
  const worth = inputs.filter((h) => Number.isFinite(h.valueUsd) && h.valueUsd >= 1).sort((a, b) => b.valueUsd - a.valueUsd);
  const live = worth.filter((h) => !unsellable.has(holdingKey(h)));
  const hidden: HiddenHolding[] = worth
    .filter((h) => unsellable.has(holdingKey(h)))
    .map((h) => ({ network: h.network, address: h.address, symbol: h.symbol, name: h.name, valueUsd: h.valueUsd, reason: unsellable.get(holdingKey(h))! }));
  const hiddenUsd = hidden.reduce((s, h) => s + h.valueUsd, 0);
  const total = live.reduce((s, h) => s + h.valueUsd, 0);
  const holdings: Holding[] = live.map((h) => ({
    ...h,
    ...enrich.get(holdingKey(h)),
    share: total > 0 ? h.valueUsd / total : 0,
    change24hUsd: valueChangeFromPct(h.valueUsd, h.change24hPct),
    lowLiquidity: h.reserveUsd !== null && Number.isFinite(h.reserveUsd) && h.reserveUsd < LOW_LIQUIDITY_USD,
  }));
  const change = holdings.reduce((s, h) => s + (h.change24hUsd ?? 0), 0);
  const before = total - change;
  const changePct = before > 0 ? (change / before) * 100 : null;
  const top = holdings[0];

  const parts: string[] = [];
  if (holdings.length === 0) parts.push("No holdings worth $1 or more on this network.");
  else {
    parts.push(
      changePct === null || Math.abs(changePct) < 0.05
        ? "Your holdings are flat today."
        : `Your holdings are ${changePct > 0 ? "up" : "down"} ${formatSignedUsd(change).replace(/^[+-]/, "")} (${formatPct(Math.abs(changePct), { signed: false })}) today from price moves.`,
    );
    // "Biggest move" = the holding that moved the wallet most in dollars, not the largest %
    // on a tiny position.
    const mover = [...holdings].filter((h) => h.change24hUsd !== null).sort((a, b) => Math.abs(b.change24hUsd!) - Math.abs(a.change24hUsd!))[0];
    if (mover && Math.abs(mover.change24hUsd!) >= 1)
      parts.push(`Biggest move: ${mover.symbol} ${formatSignedUsd(mover.change24hUsd!)} (${formatPct(mover.change24hPct!)}).`);
    if (top && top.share >= 0.5) parts.push(`${Math.round(top.share * 100)}% of the value is in ${top.symbol}.`);
  }
  if (hidden.length)
    parts.push(`${hidden.length} token${hidden.length === 1 ? "" : "s"} that can't be sold ${hidden.length === 1 ? "is" : "are"} left out of the total (${formatUsd(hiddenUsd)} claimed value).`);
  return { totalUsd: total, change24hUsd: change, change24hPct: changePct, holdings, hidden, hiddenUsd, topShare: top?.share ?? 0, summary: parts.join(" ") };
}

/** % change in holder count over a holders-chart series ([t, count] ascending). */
export function holdersChange(points: readonly { t: number; holders: number }[]): number | null {
  if (points.length < 2) return null;
  const first = points[0].holders;
  const last = points[points.length - 1].holders;
  return first > 0 ? (last / first - 1) * 100 : null;
}
