import type { Token } from "../coingecko/endpoints";

/** Run `fn` over `items` with at most `limit` in flight. Never throws; returns settled results. */
export async function mapLimit<T, R>(items: T[], limit: number, fn: (item: T) => Promise<R>) {
  const out: PromiseSettledResult<R>[] = new Array(items.length);
  let next = 0;
  async function worker() {
    while (next < items.length) {
      const i = next++;
      try {
        out[i] = { status: "fulfilled", value: await fn(items[i]) };
      } catch (reason) {
        out[i] = { status: "rejected", reason };
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

/** Stablecoins and wrapped majors are the quote side of a move, not the story. */
const EXCLUDED_IDS = new Set([
  "usd-coin",
  "tether",
  "paypal-usd",
  "usds",
  "ethena-usde",
  "first-digital-usd",
  "dai",
  "usd1-wlfi",
  "agora-dollar",
  "global-dollar",
  "eurc",
]);
const EXCLUDED_SYMBOLS = new Set(["USDC", "USDT", "PYUSD", "USDS", "USDE", "FDUSD", "USD1", "AUSD", "USDG", "EURC", "USDH"]);

export function isExcludedBase(t: Token): boolean {
  if (t.coingeckoId && EXCLUDED_IDS.has(t.coingeckoId)) return true;
  return EXCLUDED_SYMBOLS.has(t.symbol.toUpperCase());
}
