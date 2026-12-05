import { formatPct, formatSignedUsd, formatUsd } from "../format";
import { holderKind, type HolderKind } from "./coin";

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
  reserveUsd: number | null;
}

export interface Enrichment {
  image?: string | null;
  change7dPct?: number | null;
  sparkline?: number[];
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
        ? "This wallet's holdings are flat today."
        : `This wallet's holdings are ${changePct > 0 ? "up" : "down"} ${formatUsd(Math.abs(change))} (${formatPct(Math.abs(changePct), { signed: false })}) today from price moves.`,
    );
    const mover = [...holdings].filter((h) => h.change24hUsd !== null).sort((a, b) => Math.abs(b.change24hUsd!) - Math.abs(a.change24hUsd!))[0];
    if (mover && Math.abs(mover.change24hUsd!) >= 1)
      parts.push(`Biggest move: ${mover.symbol} ${formatSignedUsd(mover.change24hUsd!)} (${formatPct(mover.change24hPct!)}).`);
    if (top && top.share >= 0.5) parts.push(`${Math.round(top.share * 100)}% of the value is in ${top.symbol}.`);
  }
  if (hidden.length)
    parts.push(`${hidden.length} token${hidden.length === 1 ? "" : "s"} that can't be sold ${hidden.length === 1 ? "is" : "are"} left out of the total (${formatUsd(hiddenUsd)} claimed value).`);
  return { totalUsd: total, change24hUsd: change, change24hPct: changePct, holdings, hidden, hiddenUsd, topShare: top?.share ?? 0, summary: parts.join(" ") };
}

export function holdersChange(points: readonly { t: number; holders: number }[]): number | null {
  if (points.length < 2) return null;
  const first = points[0].holders;
  const last = points[points.length - 1].holders;
  return first > 0 ? (last / first - 1) * 100 : null;
}

export interface TokenAddress {
  network: string;
  address: string;
  symbol: string;
  name: string;
  coingeckoId: string | null;
}

export type AddressRoleKind = Exclude<HolderKind, "other">;

export interface AddressRole {
  kind: AddressRoleKind;
  label: string;
  foundIn: string;
}

const sameAddress = (a: string, b: string) => (a.startsWith("0x") ? a.toLowerCase() === b.toLowerCase() : a === b);

/**
 * CoinGecko labels some addresses in a token's list of largest holders. When the wallet appears there with a label that
 * clearly marks an exchange, pool or locked wallet, that is what the address is. Other labels ("1", "Wallet 3", contract
 * names) say nothing reliable about the owner, so they are ignored. Lists are checked in order, largest holding first.
 */
export function addressRole(address: string, lists: readonly { symbol: string; holders: readonly { address: string; label?: string | null }[] }[]): AddressRole | null {
  for (const list of lists) {
    const match = list.holders.find((h) => sameAddress(address, h.address));
    const kind = holderKind(match?.label);
    if (match?.label && kind && kind !== "other") return { kind, label: match.label.trim(), foundIn: list.symbol };
  }
  return null;
}

/** All-time DEX trades above which an address almost certainly trades by machine: people rarely make more than a few thousand. */
export const BOT_TRADES = 50_000;

export interface BotActivity {
  trades: number;
  tokens: number;
}

export function botActivity(stats: readonly { buys: number | null; sells: number | null }[]): BotActivity | null {
  const counts = stats.map((s) => (s.buys ?? 0) + (s.sells ?? 0));
  const trades = counts.reduce((a, b) => a + b, 0);
  return trades >= BOT_TRADES ? { trades, tokens: counts.filter((c) => c > 0).length } : null;
}

const ROLE_MEANING: Record<AddressRoleKind, { what: string; so: string }> = {
  exchange: { what: "an exchange wallet", so: "It holds funds for many customers, so its holdings and profit and loss are not one person's." },
  pool: { what: "a trading pool or staking contract", so: "Its tokens back trades or stakes for many users, so they are not one person's holdings." },
  locked: { what: "a locked, team or treasury wallet", so: "Its tokens are usually held back from the market, so moves here are rare and tend to be announced." },
};

export function roleText(role: AddressRole): string {
  const m = ROLE_MEANING[role.kind];
  return `CoinGecko labels this address "${role.label}" among the largest ${role.foundIn} holders: ${m.what}. ${m.so}`;
}

export function botText(bot: BotActivity): string {
  return `This address has made ${bot.trades.toLocaleString("en-US")} DEX trades across ${bot.tokens} ${bot.tokens === 1 ? "token" : "tokens"}, far more than a person usually makes. It is most likely an automated trading bot or market maker, so its profit and loss reflects a strategy rather than one person's picks.`;
}
