import "server-only";
import { serverNow } from "../../clock";
import { getCoinDetail, getOnchainTokens, getTokenTrades, onchainToken } from "../../coingecko/coin";
import { getCoinMarkets } from "../../coingecko/market";
import { mapLimit } from "../../concurrency";
import { buildWhaleWatch, isTrackerToken, summarizeWhales, WHALE_MIN_USD, type WhaleWatch } from "../activity";
import { cachedJson } from "../cache";

const TOKENS = 8;
const CANDIDATES = 60;
const MAX_RANKED = 30;

export function getWhaleWatch(): Promise<WhaleWatch | null> {
  return cachedJson("whales:v4", 15 * 60, async () => {
    const now = serverNow();
    const markets = await getCoinMarkets({ category: "solana-ecosystem", order: "volume_desc", perPage: CANDIDATES, ttl: 900 });
    const candidates = markets.filter((m) => m.id !== "solana" && !/usd/i.test(m.symbol));
    const details = await mapLimit(candidates, 6, async (m) => {
      const d = await getCoinDetail(m.id);
      const token = onchainToken(d);
      return d.asset_platform_id === "solana" && token?.network === "solana" && !isTrackerToken(d.categories ?? []) ? { m, address: token.address } : null;
    });
    const native = details.flatMap((r) => (r.status === "fulfilled" && r.value ? [r.value] : [])).slice(0, MAX_RANKED);
    const onchain = await getOnchainTokens(
      "solana",
      native.map((n) => n.address),
    );
    const volumeByAddress = new Map(onchain.map((t) => [t.address, t.dexVolume24h]));
    const picked = native
      .map((n) => ({ ...n, dexVolume24h: volumeByAddress.get(n.address) ?? null }))
      .filter((n): n is typeof n & { dexVolume24h: number } => n.dexVolume24h !== null && n.dexVolume24h > 0)
      .sort((a, b) => b.dexVolume24h - a.dexVolume24h)
      .slice(0, TOKENS);
    const items = await mapLimit(picked, 4, async ({ m, address, dexVolume24h }) => {
      const symbol = m.symbol.toUpperCase();
      const trades = await getTokenTrades("solana", address, WHALE_MIN_USD);
      return { id: m.id, symbol, name: m.name, image: m.image ?? null, dexVolume24h, whales: summarizeWhales(trades, symbol, WHALE_MIN_USD, now) };
    });
    return buildWhaleWatch(
      items.flatMap((r) => (r.status === "fulfilled" ? [r.value] : [])),
      WHALE_MIN_USD,
    );
  });
}
