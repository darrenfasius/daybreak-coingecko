import "server-only";
import { serverNow } from "../../clock";
import { getCoinDetail, getTokenTrades, onchainToken } from "../../coingecko/coin";
import { getCoinMarkets } from "../../coingecko/market";
import { mapLimit } from "../../ingest/util";
import { buildWhaleWatch, isTrackerToken, summarizeWhales, whaleThreshold, type WhaleWatch } from "../activity";
import { cachedJson } from "../cache";

const TOKENS = 8;

/**
 * Today's whale watch: big on-chain buys vs sells over the last 24h for the most-traded
 * tokens issued on Solana. Tokens are picked from data, not a fixed list: CoinGecko's
 * Solana ecosystem by 24h volume, keeping coins whose home chain is Solana and dropping
 * ones that only track another asset (stablecoins, staked SOL, wrapped or tokenized assets).
 * Cached 15 minutes; coin details are cached for an hour by the client.
 */
export function getWhaleWatch(): Promise<WhaleWatch | null> {
  return cachedJson("whales:v3", 15 * 60, async () => {
    const now = serverNow();
    const markets = await getCoinMarkets({ category: "solana-ecosystem", order: "volume_desc", perPage: 40, ttl: 900 });
    // Cheap first pass on the symbol; the category check below is the real filter.
    const candidates = markets.filter((m) => m.id !== "solana" && !/usd/i.test(m.symbol));
    const details = await mapLimit(candidates, 6, async (m) => {
      try {
        const d = await getCoinDetail(m.id);
        const token = onchainToken(d);
        const native = d.asset_platform_id === "solana" && token?.network === "solana";
        return native && !isTrackerToken(d.categories ?? []) ? { m, token: token! } : null;
      } catch {
        return null;
      }
    });
    // Keeps market order (most traded first); mapLimit returns settled results in input order.
    const picked = details.flatMap((r) => (r.status === "fulfilled" && r.value ? [r.value] : [])).slice(0, TOKENS);
    const items = await mapLimit(picked, 4, async ({ m, token }) => {
      const symbol = m.symbol.toUpperCase();
      const threshold = whaleThreshold(m.total_volume);
      const trades = await getTokenTrades(token.network, token.address, threshold).catch(() => null);
      return { id: m.id, symbol, name: m.name, image: m.image ?? null, whales: trades ? summarizeWhales(trades, symbol, threshold, now) : null };
    });
    return buildWhaleWatch(items.flatMap((r) => (r.status === "fulfilled" ? [r.value] : [])));
  });
}
