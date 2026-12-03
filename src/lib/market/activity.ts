import { formatUsd } from "../format";

/**
 * On-chain activity for a coin page: big trades, the most profitable traders, where its
 * liquidity sits, and who holds the supply that isn't circulating yet. Pure functions over
 * CoinGecko responses; each returns null when there's nothing honest to say.
 */

const HOUR = 3_600_000;
const short = (a: string) => `${a.slice(0, 4)}…${a.slice(-4)}`;
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const side = (x: { count: number; usd: number }, w: string) => (x.count ? `${plural(x.count, w)} (${formatUsd(x.usd)})` : `no ${w}s`);

// ---------------------------------------------------------------- whale trades

/**
 * The smallest trade that counts as "big" for this coin, scaled to how much it trades,
 * so a small token still shows its notable trades and a large one isn't flooded.
 */
export function whaleThreshold(volume24hUsd: number | null): number {
  // CoinGecko's 24h volume includes centralized exchanges; on-chain trades are much smaller,
  // so these cutoffs sit well below what "big" would mean on an exchange.
  const v = volume24hUsd ?? 0;
  if (v >= 20e6) return 5_000;
  if (v >= 2e6) return 2_500;
  if (v >= 200e3) return 1_000;
  return 250;
}

export interface TradeInput {
  kind: "buy" | "sell";
  volume_in_usd: number;
  block_timestamp: string;
  tx_hash: string;
  tx_from_address?: string | null;
  pool_dex?: string | null;
  is_anomalous?: boolean | null;
}

export interface WhaleSummary {
  threshold: number;
  /** Hours of history the trades cover (the API returns at most 300 trades from the last 24h). */
  hours: number;
  buys: { count: number; usd: number };
  sells: { count: number; usd: number };
  net: number;
  biggest: { kind: "buy" | "sell"; usd: number; at: number; wallet: string | null; dex: string | null; tx: string }[];
  text: string;
  tone: "up" | "down" | "neutral";
}

const API_TRADE_CAP = 300;

export function summarizeWhales(trades: readonly TradeInput[], symbol: string, threshold: number, now: number): WhaleSummary | null {
  const ok = trades.filter((t) => !t.is_anomalous && Number.isFinite(t.volume_in_usd) && t.volume_in_usd >= threshold);
  if (ok.length === 0) return null;
  const sum = (k: "buy" | "sell") => {
    const xs = ok.filter((t) => t.kind === k);
    return { count: xs.length, usd: xs.reduce((s, t) => s + t.volume_in_usd, 0) };
  };
  const buys = sum("buy");
  const sells = sum("sell");
  const net = buys.usd - sells.usd;
  const oldest = Math.min(...ok.map((t) => Date.parse(t.block_timestamp)));
  // With the cap reached, the window is however far back those 300 trades go.
  const hours = trades.length >= API_TRADE_CAP ? Math.max(1, Math.round((now - oldest) / HOUR)) : 24;
  const window = hours >= 24 ? "in the last 24 hours" : `in the last ${hours} hours`;
  const total = buys.usd + sells.usd;
  const lean = Math.abs(net) < total * 0.1 ? "about even" : net > 0 ? `${formatUsd(net)} more bought than sold` : `${formatUsd(-net)} more sold than bought`;
  return {
    threshold,
    hours,
    buys,
    sells,
    net,
    biggest: [...ok]
      .sort((a, b) => b.volume_in_usd - a.volume_in_usd)
      .slice(0, 6)
      .map((t) => ({ kind: t.kind, usd: t.volume_in_usd, at: Date.parse(t.block_timestamp), wallet: t.tx_from_address ? short(t.tx_from_address) : null, dex: t.pool_dex ? dexName(t.pool_dex) : null, tx: t.tx_hash })),
    text: `${symbol} trades over ${formatUsd(threshold)} ${window}: ${side(buys, "buy")} and ${side(sells, "sell")}, ${lean}.`,
    tone: Math.abs(net) < total * 0.1 ? "neutral" : net > 0 ? "up" : "down",
  };
}

// ---------------------------------------------------------------- top traders

export interface TraderInput {
  address: string;
  name?: string | null;
  label?: string | null;
  realized_pnl_usd: number | null;
  token_balance: number | null;
  average_buy_price_usd: number | null;
  average_sell_price_usd: number | null;
  total_buy_usd: number | null;
  total_sell_usd: number | null;
  explorer_url?: string | null;
}

export interface TraderSummary {
  count: number;
  totalProfit: number;
  bought: number;
  sold: number;
  /** bought/sold are lifetime USD totals; CoinGecko's realized profit is close to sold − bought. */
  rows: { who: string; profit: number; bought: number | null; sold: number | null; holding: number | null; url: string | null }[];
  text: string;
  tone: "up" | "down" | "neutral";
}

export function summarizeTraders(traders: readonly TraderInput[], symbol: string): TraderSummary | null {
  const ok = traders.filter((t) => t.realized_pnl_usd !== null && t.realized_pnl_usd > 0);
  if (ok.length === 0) return null;
  const totalProfit = ok.reduce((s, t) => s + t.realized_pnl_usd!, 0);
  const bought = ok.reduce((s, t) => s + (t.total_buy_usd ?? 0), 0);
  const sold = ok.reduce((s, t) => s + (t.total_sell_usd ?? 0), 0);
  const ratio = bought > 0 ? sold / bought : Infinity;
  const habit =
    ratio > 1.1
      ? `Together they've sold ${formatUsd(sold)} and bought ${formatUsd(bought)}: mostly taking profit.`
      : ratio < 0.9
        ? `Together they've bought ${formatUsd(bought)} and sold ${formatUsd(sold)}: still adding.`
        : `They've bought and sold about the same amount (${formatUsd(bought)} vs ${formatUsd(sold)}).`;
  return {
    count: ok.length,
    totalProfit,
    bought,
    sold,
    rows: ok.slice(0, 5).map((t) => ({
      who: t.label || t.name || short(t.address),
      profit: t.realized_pnl_usd!,
      bought: t.total_buy_usd,
      sold: t.total_sell_usd,
      holding: t.token_balance !== null && t.token_balance > 0 ? t.token_balance : null,
      url: t.explorer_url ?? null,
    })),
    text: `The ${ok.length} most profitable ${symbol} traders have made ${formatUsd(totalProfit)} in profit from it. ${habit}`,
    tone: ratio > 1.1 ? "down" : ratio < 0.9 ? "up" : "neutral",
  };
}

// ---------------------------------------------------------------- liquidity

export interface PoolInput {
  address: string;
  name: string;
  dex: string | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
}

export interface LiquiditySummary {
  total: number;
  pools: number;
  /** Total liquidity as a share of market cap, 0..1, when the market cap is known. */
  ofMarketCap: number | null;
  level: "very thin" | "thin" | "moderate" | "deep";
  top: { name: string; dex: string | null; liquidity: number; volume24h: number | null }[];
  text: string;
  tone: "up" | "down" | "neutral";
}

/** Below these totals, trades of a few thousand dollars can move the price noticeably. */
const VERY_THIN = 50_000;
const THIN = 500_000;
const DEEP = 5_000_000;

/** "raydium-clmm" → "Raydium CLMM", "uniswap_v3" → "Uniswap V3". */
export function dexName(id: string): string {
  const upper = new Set(["clmm", "amm", "dlmm", "cpmm", "dex", "lb"]);
  return id
    .split(/[-_]/)
    .filter(Boolean)
    .map((w) => (upper.has(w) ? w.toUpperCase() : /^v\d+$/.test(w) ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)))
    .join(" ");
}

export function summarizeLiquidity(pools: readonly PoolInput[], symbol: string, marketCap: number | null): LiquiditySummary | null {
  const ok = pools.filter((p) => p.liquidityUsd !== null && p.liquidityUsd > 0);
  if (ok.length === 0) return null;
  const total = ok.reduce((s, p) => s + p.liquidityUsd!, 0);
  const top = [...ok].sort((a, b) => b.liquidityUsd! - a.liquidityUsd!);
  const level = total < VERY_THIN ? "very thin" : total < THIN ? "thin" : total < DEEP ? "moderate" : "deep";
  const where = `across ${ok.length === 20 ? "its 20 most active" : ok.length} pool${ok.length === 1 ? "" : "s"}`;
  const lead = top[0];
  const leadText = `${lead.name}${lead.dex ? ` on ${dexName(lead.dex)}` : ""}`;
  const text =
    level === "moderate" || level === "deep"
      ? `${formatUsd(total)} is available to trade ${symbol} on-chain ${where}. The deepest is ${leadText}.`
      : `Only ${formatUsd(total)} is available to trade ${symbol} on-chain ${where}: ${level === "very thin" ? "even a small trade" : "a large trade"} can move its price a lot.`;
  return {
    total,
    pools: ok.length,
    ofMarketCap: marketCap && marketCap > 0 ? total / marketCap : null,
    level,
    top: top.slice(0, 4).map((p) => ({ name: p.name, dex: p.dex ? dexName(p.dex) : null, liquidity: p.liquidityUsd!, volume24h: p.volume24hUsd })),
    text,
    tone: level === "thin" || level === "very thin" ? "down" : "neutral",
  };
}

// ---------------------------------------------------------------- locked supply

export interface SupplyInput {
  supply_data: { total_supply?: number | null; circulating_supply?: number | null };
  non_circulating_wallets: { address: string; label?: string | null; balance: number; percentage_of_total_supply: number; anomaly?: boolean | null }[];
}

export interface LockedSupplySummary {
  /** Percent of total supply held by the tracked non-circulating wallets. */
  lockedPct: number;
  circulatingPct: number | null;
  wallets: number;
  /** Wallets CoinGecko flagged as anomalous, left out of the totals. */
  flagged: number;
  groups: { label: string; pct: number; wallets: number }[];
  text: string;
}

export function summarizeLockedSupply(s: SupplyInput, symbol: string): LockedSupplySummary | null {
  const ok = s.non_circulating_wallets.filter((w) => !w.anomaly && Number.isFinite(w.percentage_of_total_supply) && w.percentage_of_total_supply > 0);
  if (ok.length === 0) return null;
  const byLabel = new Map<string, { pct: number; wallets: number }>();
  for (const w of ok) {
    const k = w.label?.trim() || "Unlabelled";
    const g = byLabel.get(k) ?? { pct: 0, wallets: 0 };
    g.pct += w.percentage_of_total_supply;
    g.wallets += 1;
    byLabel.set(k, g);
  }
  const groups = [...byLabel.entries()].map(([label, g]) => ({ label, ...g })).sort((a, b) => b.pct - a.pct);
  const lockedPct = groups.reduce((a, g) => a + g.pct, 0);
  const { total_supply: total, circulating_supply: circ } = s.supply_data;
  const circulatingPct = total && circ ? Math.min(100, (circ / total) * 100) : null;
  const lead = groups[0];
  return {
    lockedPct,
    circulatingPct,
    wallets: ok.length,
    flagged: s.non_circulating_wallets.length - ok.length,
    groups: groups.slice(0, 6),
    text: `Labelled ${plural(ok.length, "wallet").replace(/^\d+ /, "")} that aren't circulating yet hold ${lockedPct.toFixed(0)}% of all ${symbol}. The largest: ${lead.label} (${lead.pct.toFixed(1)}%).`,
  };
}

// ---------------------------------------------------------------- whale watch (Today)

/** Coins that only track another asset (stablecoins, staked or wrapped tokens, fund shares). */
const TRACKER_CATEGORY = /stablecoin|liquid stak|liquid restak|wrapped|bridged|tokenized|real world assets|yield-bearing/i;

export function isTrackerToken(categories: readonly (string | null)[]): boolean {
  return categories.some((c) => !!c && TRACKER_CATEGORY.test(c));
}

export interface WhaleWatchRow {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  threshold: number;
  buys: { count: number; usd: number };
  sells: { count: number; usd: number };
  net: number;
  tone: "up" | "down" | "neutral";
  biggest: { kind: "buy" | "sell"; usd: number; at: number } | null;
}

export interface WhaleWatch {
  rows: WhaleWatchRow[];
  /** Tokens checked, including those with no big trades. */
  checked: number;
  buying: number;
  selling: number;
  biggest: { symbol: string; kind: "buy" | "sell"; usd: number; at: number } | null;
  lead: string;
  headline: string;
}

/** Combines per-token whale summaries into the Today view, most one-sided first. */
export function buildWhaleWatch(items: readonly { id: string; symbol: string; name: string; image: string | null; whales: WhaleSummary | null }[]): WhaleWatch | null {
  const rows: WhaleWatchRow[] = items
    .filter((i) => i.whales)
    .map((i) => {
      const w = i.whales!;
      const b = w.biggest[0];
      return { id: i.id, symbol: i.symbol, name: i.name, image: i.image, threshold: w.threshold, buys: w.buys, sells: w.sells, net: w.net, tone: w.tone, biggest: b ? { kind: b.kind, usd: b.usd, at: b.at } : null };
    })
    .sort((a, b) => Math.abs(b.net) - Math.abs(a.net));
  if (rows.length === 0) return null;
  const buying = rows.filter((r) => r.tone === "up").length;
  const selling = rows.filter((r) => r.tone === "down").length;
  const top = rows.filter((r) => r.biggest).sort((a, b) => b.biggest!.usd - a.biggest!.usd)[0];
  const most = (tone: "up" | "down") => rows.filter((r) => r.tone === tone).sort((a, b) => (tone === "up" ? b.net - a.net : a.net - b.net))[0];
  const mb = most("up");
  const ms = most("down");
  const lead =
    buying > selling
      ? `Big traders were net buyers of ${buying} of ${rows.length} top Solana tokens`
      : selling > buying
        ? `Big traders were net sellers of ${selling} of ${rows.length} top Solana tokens`
        : `Big traders were split across ${rows.length} top Solana tokens`;
  const detail = [mb && `most bought: ${mb.symbol} (+${formatUsd(mb.net)})`, ms && `most sold: ${ms.symbol} (−\u2060${formatUsd(-ms.net)})`].filter(Boolean).join(", ");
  return {
    rows,
    checked: items.length,
    buying,
    selling,
    biggest: top ? { symbol: top.symbol, ...top.biggest! } : null,
    lead,
    headline: `${lead}${detail ? `; ${detail}` : ""}.`,
  };
}
