/** CoinGecko image hosts that /api/img will proxy. */
export const PROXY_IMAGE_HOSTS = new Set(["coin-images.coingecko.com", "assets.coingecko.com"]);

/**
 * Same-origin URL for a CoinGecko image, so it can be drawn into a canvas or a
 * rendered video without CORS errors. Anything else returns null.
 */
export function proxiedImage(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || !PROXY_IMAGE_HOSTS.has(u.hostname)) return null;
    return `/api/img?url=${encodeURIComponent(u.toString())}`;
  } catch {
    return null;
  }
}
