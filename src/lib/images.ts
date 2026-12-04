export const PROXY_IMAGE_HOSTS = new Set(["coin-images.coingecko.com", "assets.coingecko.com", "assets.geckoterminal.com"]);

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
