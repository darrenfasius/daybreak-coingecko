import { searchCoins } from "@/lib/coingecko/coin";
import { getCoinMarkets, getTrending } from "@/lib/coingecko/market";

export const dynamic = "force-dynamic";

export interface SearchHit {
  id: string;
  name: string;
  symbol: string;
  rank: number | null;
  thumb: string | null;
  price: number | null;
  change24h: number | null;
}

/**
 * Coin search for the search box and widget. With a query: CoinGecko's top matches.
 * Without one: what's trending on CoinGecko. Both are enriched with price and 24h change
 * from /coins/markets in one batched call; coins with no market data keep nulls.
 */
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim() ?? "";
  if (q.length > 50) return Response.json({ mode: "search", coins: [] });
  try {
    const base = q
      ? (await searchCoins(q)).slice(0, 8).map((c) => ({ id: c.id, name: c.name, symbol: c.symbol, rank: c.market_cap_rank, thumb: c.large ?? c.thumb ?? null }))
      : (await getTrending()).coins.slice(0, 6).map(({ item: c }) => ({ id: c.id, name: c.name, symbol: c.symbol, rank: c.market_cap_rank, thumb: c.small ?? null }));

    const markets = base.length ? await getCoinMarkets({ ids: base.map((c) => c.id), perPage: base.length, ttl: 120 }).catch(() => []) : [];
    const byId = new Map(markets.map((m) => [m.id, m]));
    const coins: SearchHit[] = base.map((c) => {
      const m = byId.get(c.id);
      return {
        ...c,
        symbol: c.symbol.toUpperCase(),
        thumb: m?.image ?? c.thumb,
        price: m?.current_price ?? null,
        change24h: m?.price_change_percentage_24h_in_currency ?? m?.price_change_percentage_24h ?? null,
      };
    });
    return Response.json({ mode: q ? "search" : "trending", coins }, { headers: { "cache-control": "private, max-age=60" } });
  } catch {
    return Response.json({ error: "Search is unavailable right now" }, { status: 502 });
  }
}
