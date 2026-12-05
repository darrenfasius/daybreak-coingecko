import "server-only";
import { serverNow } from "../../clock";
import { formatUsd } from "../../format";
import { getCoinMarkets } from "../../coingecko/market";
import { getNewSolanaPools, getTrendingSolanaPools, NEW_POOL_FILTER, type ScreenPool } from "../../coingecko/pools";
import { getTokenInfo, type TokenInfo } from "../../coingecko/wallet";
import { mapLimit } from "../../concurrency";
import { proxiedImage } from "../../images";
import { httpUrl } from "../../safe-url";
import { cachedJson, type CacheOptions } from "../cache";
import { headlineChecks, safetyChecks, sameNameCounts, screenSummary, verdictOf, type SafetyCheck, type Verdict } from "../solana-safety";

export const SCREEN_SIZE = 10;

export interface ScreenedToken {
  address: string;
  symbol: string;
  name: string;
  image: string | null;
  coingeckoId: string | null;
  dex: string | null;
  poolUrl: string | null;
  ageHours: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  verdict: Verdict;
  headline: SafetyCheck[];
  checks: SafetyCheck[];
}

export interface ScreenList {
  tokens: ScreenedToken[];
  summary: string;
  unchecked: number;
}

export interface SolanaScreen {
  fresh: ScreenList | null;
  trending: ScreenList | null;
  generatedAt: number;
}

function uniqueByToken(pools: readonly ScreenPool[], limit: number): ScreenPool[] {
  const seen = new Set<string>();
  const out: ScreenPool[] = [];
  for (const p of pools) {
    if (!p.token.symbol || seen.has(p.token.address)) continue;
    seen.add(p.token.address);
    out.push(p);
    if (out.length === limit) break;
  }
  return out;
}

interface Listed {
  id: string;
  name: string;
}

function screenList(pools: ScreenPool[], infos: Map<string, TokenInfo>, listedBySymbol: Map<string, Listed>, now: number, what: string): ScreenList {
  const sameName = sameNameCounts(pools.map((p) => p.token.symbol!));
  const tokens: ScreenedToken[] = [];
  let unchecked = 0;
  pools.forEach((p, i) => {
    const info = infos.get(p.token.address);
    if (!info) {
      unchecked++;
      return;
    }
    const symbol = p.token.symbol!;
    const listed = listedBySymbol.get(symbol.toUpperCase());
    const coingeckoId = p.token.coingeckoId ?? info.coingecko_coin_id ?? null;
    const copies = listed && listed.id !== coingeckoId && !(coingeckoId && info.gt_verified) ? listed.name : null;
    const checks = safetyChecks({
      symbol,
      mintAuthority: info.mint_authority,
      freezeAuthority: info.freeze_authority,
      honeypot: info.is_honeypot,
      creatorPct: info.developer_holding_percentage,
      holders: info.holders?.count ?? null,
      top10Pct: info.holders?.distribution_percentage?.top_10 ?? null,
      liquidityUsd: p.liquidityUsd,
      volume24hUsd: p.volume24hUsd,
      gtScore: info.gt_score ?? null,
      gtVerified: info.gt_verified ?? null,
      copies,
      sameNameCount: sameName[i],
    });
    tokens.push({
      address: p.token.address,
      symbol,
      name: p.token.name ?? info.name ?? symbol,
      image: proxiedImage(p.token.image),
      coingeckoId,
      dex: p.dex,
      poolUrl: httpUrl(`https://www.geckoterminal.com/solana/pools/${encodeURIComponent(p.poolAddress)}`),
      ageHours: p.createdAt === null ? null : Math.max(0, (now - p.createdAt) / 3_600_000),
      liquidityUsd: p.liquidityUsd,
      volume24hUsd: p.volume24hUsd,
      verdict: verdictOf(checks),
      headline: headlineChecks(checks),
      checks,
    });
  });
  return { tokens, unchecked, summary: screenSummary(tokens.map((t) => t.verdict), what) };
}

export function getSolanaScreen(options?: CacheOptions): Promise<SolanaScreen> {
  return cachedJson(
    "solana-screen:v3",
    15 * 60,
    async () => {
      const now = serverNow();
      const [freshR, trendingR, listedR] = await Promise.allSettled([getNewSolanaPools(), getTrendingSolanaPools(), getCoinMarkets({ perPage: 250, ttl: 3600 })]);
      const fresh = freshR.status === "fulfilled" ? uniqueByToken(freshR.value, SCREEN_SIZE) : null;
      const trending = trendingR.status === "fulfilled" ? uniqueByToken(trendingR.value, SCREEN_SIZE) : null;
      if (!fresh && !trending) throw new Error("Solana pools unavailable");
      const addresses = [...new Set([...(fresh ?? []), ...(trending ?? [])].map((p) => p.token.address))];
      const results = await mapLimit(addresses, 4, (a) => getTokenInfo("solana", a));
      const infos = new Map<string, TokenInfo>();
      addresses.forEach((a, i) => {
        const r = results[i];
        if (r.status === "fulfilled") infos.set(a, r.value);
      });
      const listedBySymbol = new Map<string, Listed>();
      if (listedR.status === "fulfilled")
        for (const m of listedR.value) if (!listedBySymbol.has(m.symbol.toUpperCase())) listedBySymbol.set(m.symbol.toUpperCase(), { id: m.id, name: m.name });
      const minVolume = formatUsd(NEW_POOL_FILTER.minVolumeUsd);
      return {
        fresh: fresh ? screenList(fresh, infos, listedBySymbol, now, `new tokens with over ${minVolume} traded since launch`) : null,
        trending: trending ? screenList(trending, infos, listedBySymbol, now, "trending Solana tokens") : null,
        generatedAt: now,
      };
    },
    options,
  );
}
