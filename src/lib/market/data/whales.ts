import "server-only";
import { serverNow } from "../../clock";
import { getCoinDetail, getTokenTrades, onchainToken } from "../../coingecko/coin";
import { getCoinMarkets } from "../../coingecko/market";
import { mapLimit } from "../../concurrency";
import { buildWhaleWatch, isTrackerToken, summarizeWhales, whaleThreshold, type WhaleWatch } from "../activity";
import { cachedJson } from "../cache";

const TOKENS = 8;

export function getWhaleWatch(): Promise<WhaleWatch | null> {
  return cachedJson("whales:v3", 15 * 60, async () => {
    const now = serverNow();
    const markets = await getCoinMarkets({ category: "solana-ecosystem", order: "volume_desc", perPage: 40, ttl: 900 });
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
