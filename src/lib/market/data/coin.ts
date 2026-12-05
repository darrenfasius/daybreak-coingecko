import "server-only";
import {
  getCoinDetail,
  getCoinInsights,
  getCoinNews,
  getCoinOpenInterest,
  getHoldersChart,
  getSupplyBreakdown,
  getTokenPools,
  getTokenTrades,
  getTopHolders,
  getTopTraders,
  onchainToken,
} from "../../coingecko/coin";
import { serverNow } from "../../clock";
import { largestTrade, summarizeLiquidity, summarizeLockedSupply, summarizeTraders, summarizeWhales, WHALE_MIN_USD, type LiquiditySummary, type LockedSupplySummary, type TraderSummary, type WhaleSummary } from "../activity";
import { CoinGeckoError } from "../../coingecko/client";
import { coinTakeaways, holderKind, sharedHolders, significantShared, topShare, type HolderKind, type SharedHolders, type Takeaway } from "../coin";
import { holdersChange } from "../wallet";
import { getTokenInfo } from "../../coingecko/wallet";
import { safetyChecks, safetySummary, verdictOf, type SafetyCheck, type Verdict } from "../solana-safety";
import { PERIODS, type Period } from "../series";
import { getAssetDetail, type AssetDetail } from "./overview";
import { httpUrl, xHandle } from "../../safe-url";

export interface CoinPage {
  id: string;
  symbol: string;
  name: string;
  image: string | null;
  rank: number | null;
  categories: string[];
  description: string | null;
  homepage: string | null;
  twitter: string | null;
  asset: AssetDetail;
  stats: {
    marketCap: number | null;
    fdv: number | null;
    volume24h: number | null;
    ath: number | null;
    athChangePct: number | null;
    athDate: string | null;
    change: { "7d": number | null; "30d": number | null; "1y": number | null };
    circulating: number | null;
    totalSupply: number | null;
    maxSupply: number | null;
  };
  onchain: { network: string; address: string } | null;
  holders: {
    now: number | null;
    change7dPct: number | null;
    change30dPct: number | null;
    series: [number, number][];
    top: { rank: number; label: string | null; kind: HolderKind | null; address: string; percentage: number }[];
    top10Share: number | null;
    top10Shared: SharedHolders | null;
  } | null;
  vsBtc: Partial<Record<Period, { coin: number; btc: number }>>;
  openInterest: { usd: number; change24hPct: number | null; fundingRate: number | null } | null;
  insights: { title: string; description: string; postedAt: number }[];
  news: { title: string; url: string; image: string | null; source: string | null; postedAt: number }[];
  takeaways: Takeaway[];
  whales: WhaleSummary | null;
  dexTrades: { threshold: number; largest: { kind: "buy" | "sell"; usd: number; at: number } | null } | null;
  traders: TraderSummary | null;
  liquidity: LiquiditySummary | null;
  lockedSupply: LockedSupplySummary | null;
  safety: { verdict: Verdict; summary: string; checks: SafetyCheck[] } | null;
}

const SMALL_TRADE_USD = 1_000;

export class CoinNotFound extends Error {}

type TokenInfo = Awaited<ReturnType<typeof getTokenInfo>>;

function coinSafety(symbol: string, info: TokenInfo, holders: CoinPage["holders"], liquidity: LiquiditySummary | null): CoinPage["safety"] {
  const shared = significantShared(holders?.top10Shared);
  const checks = safetyChecks({
    symbol,
    mintAuthority: info.mint_authority,
    freezeAuthority: info.freeze_authority,
    honeypot: info.is_honeypot,
    creatorPct: info.developer_holding_percentage,
    holders: holders?.now ?? info.holders?.count ?? null,
    top10Pct: holders?.top10Share !== null && holders?.top10Share !== undefined ? holders.top10Share * 100 : (info.holders?.distribution_percentage?.top_10 ?? null),
    sharedPct: shared ? shared.share * 100 : null,
    liquidityUsd: liquidity?.total ?? null,
    gtScore: info.gt_score ?? null,
    gtVerified: info.gt_verified ?? null,
  });
  if (checks.length === 0) return null;
  return { verdict: verdictOf(checks), summary: safetySummary(symbol, checks), checks };
}

async function opt<T>(fn: () => Promise<T>): Promise<T | null> {
  try {
    return await fn();
  } catch {
    return null;
  }
}

const n = (x: number | null | undefined) => (typeof x === "number" && Number.isFinite(x) ? x : null);

export async function getCoinPage(id: string): Promise<CoinPage> {
  let detail;
  try {
    detail = await getCoinDetail(id);
  } catch (e) {
    if (e instanceof CoinGeckoError && e.status === 404) throw new CoinNotFound(id);
    throw e;
  }
  const md = detail.market_data;
  const token = onchainToken(detail);

  const [asset, btc, insights, news, oi, holders7, holders30, top, trades, traders, pools, supply, info] = await Promise.all([
    getAssetDetail(id),
    id === "bitcoin" ? Promise.resolve(null) : opt(() => getAssetDetail("bitcoin")),
    opt(() => getCoinInsights(id)),
    opt(() => getCoinNews(id)),
    opt(() => getCoinOpenInterest(id)),
    token ? opt(() => getHoldersChart(token.network, token.address, 7)) : Promise.resolve(null),
    token ? opt(() => getHoldersChart(token.network, token.address, 30)) : Promise.resolve(null),
    token ? opt(() => getTopHolders(token.network, token.address, 10)) : Promise.resolve(null),
    token ? opt(() => getTokenTrades(token.network, token.address, WHALE_MIN_USD)) : Promise.resolve(null),
    token ? opt(() => getTopTraders(token.network, token.address, 20)) : Promise.resolve(null),
    token ? opt(() => getTokenPools(token.network, token.address)) : Promise.resolve(null),
    opt(() => getSupplyBreakdown(id)),
    token?.network === "solana" ? opt(() => getTokenInfo("solana", token.address)) : Promise.resolve(null),
  ]);

  const vsBtc: CoinPage["vsBtc"] = {};
  if (btc)
    for (const p of PERIODS) {
      const c = asset.change[p]?.pct;
      const b = btc.change[p]?.pct;
      if (c !== undefined && b !== undefined) vsBtc[p] = { coin: c, btc: b };
    }

  const series30 = holders30 ?? [];
  const holders =
    token && (holders7 || holders30 || top)
      ? {
          now: series30.at(-1)?.holders ?? holders7?.at(-1)?.holders ?? null,
          change7dPct: holders7 ? holdersChange(holders7) : null,
          change30dPct: holders30 ? holdersChange(holders30) : null,
          series: series30.map((p) => [p.t, p.holders] as [number, number]),
          top: (top?.holders ?? []).map((h) => ({ rank: h.rank, label: h.label ?? null, kind: holderKind(h.label), address: h.address, percentage: h.percentage })),
          top10Share: top ? topShare(top.holders) : null,
          top10Shared: top ? sharedHolders(top.holders) : null,
        }
      : null;

  const stats: CoinPage["stats"] = {
    marketCap: n(md.market_cap?.usd),
    fdv: n(md.fully_diluted_valuation?.usd),
    volume24h: n(md.total_volume?.usd),
    ath: n(md.ath?.usd),
    athChangePct: n(md.ath_change_percentage?.usd),
    athDate: md.ath_date?.usd ?? null,
    change: { "7d": n(md.price_change_percentage_7d), "30d": n(md.price_change_percentage_30d), "1y": n(md.price_change_percentage_1y) },
    circulating: n(md.circulating_supply),
    totalSupply: n(md.total_supply),
    maxSupply: n(md.max_supply),
  };

  const symbol = detail.symbol.toUpperCase();
  const now = serverNow();
  const whales = trades ? summarizeWhales(trades, symbol, WHALE_MIN_USD, now) : null;
  const liquidity = pools ? summarizeLiquidity(pools, symbol, stats.marketCap) : null;
  const smallTrades = token && trades && !whales ? await opt(() => getTokenTrades(token.network, token.address, SMALL_TRADE_USD)) : null;
  const takeaways = coinTakeaways({
    symbol,
    change24hPct: asset.change["1D"]?.pct ?? n(md.price_change_percentage_24h),
    athChangePct: stats.athChangePct,
    holders7dPct: holders?.change7dPct ?? null,
    holders30dPct: holders?.change30dPct ?? null,
    top10Share: holders?.top10Share ?? null,
    top10Shared: holders?.top10Shared ?? null,
    circulating: stats.circulating,
    maxSupply: stats.maxSupply,
    totalSupply: stats.totalSupply,
    vsBtc,
  });

  const desc = detail.description?.en?.replace(/<[^>]+>/g, "").trim() ?? "";
  return {
    id,
    symbol,
    name: detail.name,
    image: detail.image?.large ?? detail.image?.small ?? asset.image,
    rank: detail.market_cap_rank ?? null,
    categories: (detail.categories ?? []).filter((c): c is string => !!c).slice(0, 6),
    description: desc ? desc.split(/(?<=\.)\s/).slice(0, 3).join(" ") : null,
    homepage: detail.links?.homepage?.map(httpUrl).find((h): h is string => h !== null) ?? null,
    twitter: xHandle(detail.links?.twitter_screen_name),
    asset,
    stats,
    onchain: token,
    holders,
    vsBtc,
    openInterest: oi ? { usd: oi.open_interest ?? 0, change24hPct: oi.open_interest_change_percentage_24h, fundingRate: oi.funding_rate } : null,
    insights: (insights ?? []).map((i) => ({ title: i.title, description: i.description, postedAt: Date.parse(i.posted_at) })),
    news: (news ?? [])
      .filter((x, i, all) => (!x.related_coin_ids || x.related_coin_ids.includes(id)) && all.findIndex((y) => y.url === x.url) === i)
      .flatMap((x) => {
        const url = httpUrl(x.url);
        return url ? [{ title: x.title, url, image: x.image ?? null, source: x.source_name ?? null, postedAt: Date.parse(x.posted_at) }] : [];
      }),
    takeaways,
    whales,
    dexTrades: token && trades ? { threshold: WHALE_MIN_USD, largest: smallTrades ? largestTrade(smallTrades) : null } : null,
    traders: traders ? summarizeTraders(traders, symbol) : null,
    liquidity,
    lockedSupply: supply ? summarizeLockedSupply(supply, symbol) : null,
    safety: info ? coinSafety(symbol, info, holders, liquidity) : null,
  };
}
