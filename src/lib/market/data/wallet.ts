import "server-only";
import { getHoldersChart } from "../../coingecko/coin";
import { getCoinMarkets } from "../../coingecko/market";
import { getTokenInfo, getWalletBalances, getWalletPnl, type WalletKind } from "../../coingecko/wallet";
import { mapLimit } from "../../concurrency";
import { isEvmAddress, isSolanaAddress } from "../../wallet/address";
import { buildWalletView, holdersChange, holdingKey, unsellableReason, type Enrichment, type TokenSafety, type WalletView } from "../wallet";

export interface WalletPnl {
  realizedUsd: number;
  unrealizedUsd: number;
  tokens: number;
  rows: { symbol: string; name: string; realizedUsd: number; unrealizedUsd: number; buys: number | null; sells: number | null }[];
}

export interface WalletOverview {
  address: string;
  kind: WalletKind;
  view: WalletView;
  pnl: WalletPnl | null;
  /** Parts that couldn't be loaded, so the UI can say so instead of showing zeros. */
  unavailable: string[];
}

export function walletKind(address: string): WalletKind | null {
  return isSolanaAddress(address) ? "solana" : isEvmAddress(address) ? "evm" : null;
}

/** Holder trends are fetched for the largest Solana tokens only (one call each). */
const HOLDER_TRENDS = 8;
const UNLISTED_CHECKS = 30;

export async function getWalletOverview(address: string): Promise<WalletOverview> {
  const kind = walletKind(address);
  if (!kind) throw new Error("Not a Solana or EVM address");
  const unavailable: string[] = [];

  const [balancesR, pnlR] = await Promise.allSettled([getWalletBalances(address, kind), getWalletPnl(address, kind)]);
  if (balancesR.status === "rejected") throw balancesR.reason;
  const balances = balancesR.value.balances;

  const inputs = balances.map((b) => ({
    network: b.network,
    address: b.address,
    symbol: (b.symbol ?? "?").toUpperCase(),
    name: b.name ?? b.symbol ?? "Unknown token",
    coingeckoId: b.coingecko_coin_id ?? null,
    balance: b.balance,
    priceUsd: b.price_usd,
    valueUsd: b.value_usd,
    change24hPct: Number.isFinite(b.h24_price_change_percentage ?? NaN) ? b.h24_price_change_percentage! : null,
    reserveUsd: Number.isFinite(b.total_reserve_in_usd ?? NaN) ? b.total_reserve_in_usd! : null,
  }));

  const enrich = new Map<string, Enrichment>();
  const ids = [...new Set(inputs.map((h) => h.coingeckoId).filter((x): x is string => !!x))].slice(0, 100);
  try {
    const markets = ids.length ? await getCoinMarkets({ ids, perPage: 100, sparkline: true, ttl: 300 }) : [];
    const byId = new Map(markets.map((m) => [m.id, m]));
    for (const h of inputs) {
      const m = h.coingeckoId ? byId.get(h.coingeckoId) : undefined;
      if (m)
        enrich.set(`${h.network}:${h.address}`, {
          image: m.image ?? null,
          change7dPct: m.price_change_percentage_7d_in_currency ?? null,
          sparkline: m.sparkline_in_7d?.price ?? [],
        });
    }
  } catch {
    unavailable.push("7-day prices");
  }

  if (kind === "solana") {
    const tokens = inputs.filter((h) => h.network === "solana" && h.address !== "11111111111111111111111111111111" && h.valueUsd >= 1).slice(0, HOLDER_TRENDS);
    const trends = await mapLimit(tokens, 4, (h) => getHoldersChart("solana", h.address, 7));
    tokens.forEach((h, i) => {
      const r = trends[i];
      const key = `${h.network}:${h.address}`;
      if (r.status === "fulfilled") enrich.set(key, { ...enrich.get(key), holdersChange7dPct: holdersChange(r.value) });
    });
  }

  const unlisted = inputs.filter((h) => !h.coingeckoId && h.valueUsd >= 1).slice(0, UNLISTED_CHECKS);
  const [listed, safetyResults] = await Promise.all([
    getCoinMarkets({ perPage: 250, ttl: 3600 }).catch(() => []),
    mapLimit(unlisted, 4, (h) => getTokenInfo(h.network, h.address)),
  ]);
  const listedCoinBySymbol = new Map(listed.map((m) => [m.symbol.toUpperCase(), m.name]));
  const safety = new Map<string, TokenSafety>();
  unlisted.forEach((h, i) => {
    const r = safetyResults[i];
    if (r.status === "fulfilled") safety.set(holdingKey(h), { isHoneypot: r.value.is_honeypot, freezeAuthority: r.value.freeze_authority });
  });
  const unsellable = new Map<string, string>();
  for (const h of inputs) {
    const reason = unsellableReason(h, safety.get(holdingKey(h)), listedCoinBySymbol);
    if (reason) unsellable.set(holdingKey(h), reason);
  }

  let pnl: WalletPnl | null = null;
  if (pnlR.status === "fulfilled") {
    const p = pnlR.value;
    const rows = p.token_stats
      .filter((t) => !unsellable.has(holdingKey(t)))
      .map((t) => ({
        symbol: (t.symbol ?? "?").toUpperCase(),
        name: t.name ?? t.symbol ?? "Unknown",
        realizedUsd: t.realized_pnl_usd,
        unrealizedUsd: t.unrealized_pnl_usd,
        buys: t.total_buy_count ?? null,
        sells: t.total_sell_count ?? null,
      }))
      .filter((r) => Number.isFinite(r.realizedUsd) || Number.isFinite(r.unrealizedUsd))
      .sort((a, b) => Math.abs(b.realizedUsd + b.unrealizedUsd) - Math.abs(a.realizedUsd + a.unrealizedUsd))
      .slice(0, 8);
    // CoinGecko returns zeros (not an error) for wallets with no tracked trades; treat that as "no data".
    const hasTrades = p.total_tokens > 0 || rows.length > 0;
    if (hasTrades) pnl = { realizedUsd: p.total_realized_pnl_usd, unrealizedUsd: p.total_unrealized_pnl_usd, tokens: p.total_tokens, rows };
  } else unavailable.push("profit and loss");

  return { address, kind, view: buildWalletView(inputs, enrich, unsellable), pnl, unavailable };
}
