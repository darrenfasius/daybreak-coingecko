import "server-only";
import { getHoldersChart, getTopHolders } from "../../coingecko/coin";
import { getCoinMarkets } from "../../coingecko/market";
import { EVM_NETWORKS, getTokenInfo, getWalletBalances, getWalletPnl, type WalletKind } from "../../coingecko/wallet";
import { mapLimit } from "../../concurrency";
import { isEvmAddress, isSolanaAddress } from "../../wallet/address";
import {
  addressRole,
  botActivity,
  buildWalletView,
  holdersChange,
  holdingKey,
  unsellableReason,
  type AddressRole,
  type BotActivity,
  type Enrichment,
  type TokenAddress,
  type TokenSafety,
  type WalletView,
} from "../wallet";

export interface WalletPnl {
  realizedUsd: number;
  unrealizedUsd: number;
  tokens: number;
  rows: { key: string; symbol: string; name: string; realizedUsd: number; unrealizedUsd: number; buys: number | null; sells: number | null }[];
}

export interface WalletOverview {
  type: "wallet";
  address: string;
  kind: WalletKind;
  view: WalletView;
  pnl: WalletPnl | null;
  role: AddressRole | null;
  bot: BotActivity | null;
  unavailable: string[];
}

export interface TokenAddressLookup {
  type: "token";
  address: string;
  kind: WalletKind;
  token: TokenAddress;
}

export type AddressLookup = WalletOverview | TokenAddressLookup;

const finiteOr0 = (x: number) => (Number.isFinite(x) ? x : 0);
const pnlTotal = (r: { realizedUsd: number; unrealizedUsd: number }) => finiteOr0(r.realizedUsd) + finiteOr0(r.unrealizedUsd);

export function walletKind(address: string): WalletKind | null {
  return isSolanaAddress(address) ? "solana" : isEvmAddress(address) ? "evm" : null;
}

const HOLDER_TRENDS = 8;
/** The address the balances endpoint uses for native SOL, which has no token holders chart. */
const NATIVE_SOL = "11111111111111111111111111111111";
const UNLISTED_CHECKS = 30;
/** How many of the wallet's largest tokens to search for the wallet among their labelled top holders. */
const ROLE_CHECKS = 5;
/** The most holders /top_holders returns per call: 40 on Solana, 50 elsewhere. */
const topHoldersMax = (network: string) => (network === "solana" ? 40 : 50);

/** A token contract's address answers /tokens/{address}/info; a wallet's address returns 404 on every network. */
async function tokenAt(address: string, kind: WalletKind): Promise<TokenAddress | null> {
  const networks = kind === "solana" ? ["solana"] : [...EVM_NETWORKS];
  const results = await mapLimit(networks, networks.length, (network) => getTokenInfo(network, address));
  for (const [i, r] of results.entries()) {
    if (r.status !== "fulfilled") continue;
    const symbol = (r.value.symbol ?? "?").toUpperCase();
    return { network: networks[i], address, symbol, name: r.value.name ?? symbol, coingeckoId: r.value.coingecko_coin_id ?? null };
  }
  return null;
}

export async function lookupAddress(address: string): Promise<AddressLookup> {
  const kind = walletKind(address);
  if (!kind) throw new Error("Not a Solana or EVM address");
  const unavailable: string[] = [];

  const [tokenR, balancesR, pnlR] = await Promise.allSettled([tokenAt(address, kind), getWalletBalances(address, kind), getWalletPnl(address, kind)]);
  if (tokenR.status === "fulfilled" && tokenR.value) return { type: "token", address, kind, token: tokenR.value };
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
        enrich.set(holdingKey(h), {
          image: m.image ?? null,
          change7dPct: m.price_change_percentage_7d_in_currency ?? null,
          sparkline: m.sparkline_in_7d?.price ?? [],
        });
    }
  } catch {
    unavailable.push("7-day prices");
  }

  if (kind === "solana") {
    const tokens = inputs.filter((h) => h.network === "solana" && h.address !== NATIVE_SOL && h.valueUsd >= 1).slice(0, HOLDER_TRENDS);
    const trends = await mapLimit(tokens, 4, (h) => getHoldersChart("solana", h.address, 7));
    tokens.forEach((h, i) => {
      const r = trends[i];
      const key = holdingKey(h);
      if (r.status === "fulfilled") enrich.set(key, { ...enrich.get(key), holdersChange7dPct: holdersChange(r.value) });
    });
  }

  const unlisted = inputs.filter((h) => !h.coingeckoId && h.valueUsd >= 1).slice(0, UNLISTED_CHECKS);
  const [listed, safetyResults] = await Promise.all([
    getCoinMarkets({ perPage: 250, ttl: 3600 }).catch(() => []),
    mapLimit(unlisted, 4, (h) => getTokenInfo(h.network, h.address)),
  ]);
  const listedCoinBySymbol = new Map<string, string>();
  for (const m of listed) if (!listedCoinBySymbol.has(m.symbol.toUpperCase())) listedCoinBySymbol.set(m.symbol.toUpperCase(), m.name);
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

  const roleCandidates = inputs.filter((h) => h.address !== NATIVE_SOL && !unsellable.has(holdingKey(h))).slice(0, ROLE_CHECKS);
  const holderLists = await mapLimit(roleCandidates, 4, async (h) => ({ symbol: h.symbol, holders: (await getTopHolders(h.network, h.address, topHoldersMax(h.network))).holders }));
  const role = addressRole(
    address,
    holderLists.flatMap((r) => (r.status === "fulfilled" ? [r.value] : [])),
  );

  let pnl: WalletPnl | null = null;
  let bot: BotActivity | null = null;
  if (pnlR.status === "fulfilled") {
    const p = pnlR.value;
    const rows = p.token_stats
      .filter((t) => !unsellable.has(holdingKey(t)))
      .map((t) => ({
        key: holdingKey(t),
        symbol: (t.symbol ?? "?").toUpperCase(),
        name: t.name ?? t.symbol ?? "Unknown",
        realizedUsd: t.realized_pnl_usd,
        unrealizedUsd: t.unrealized_pnl_usd,
        buys: t.total_buy_count ?? null,
        sells: t.total_sell_count ?? null,
      }))
      .filter((r) => Number.isFinite(r.realizedUsd) || Number.isFinite(r.unrealizedUsd))
      .sort((a, b) => Math.abs(pnlTotal(b)) - Math.abs(pnlTotal(a)))
      .slice(0, 8);
    bot = botActivity(p.token_stats.map((t) => ({ buys: t.total_buy_count ?? null, sells: t.total_sell_count ?? null })));
    const hasTrades = p.total_tokens > 0 || rows.length > 0;
    if (hasTrades) pnl = { realizedUsd: p.total_realized_pnl_usd, unrealizedUsd: p.total_unrealized_pnl_usd, tokens: p.total_tokens, rows };
  } else unavailable.push("profit and loss");

  return { type: "wallet", address, kind, view: buildWalletView(inputs, enrich, unsellable), pnl, role, bot, unavailable };
}
