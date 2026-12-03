import { PROXY_IMAGE_HOSTS } from "@/lib/images";

/**
 * Same-origin image proxy for share-as-image captures. Some CoinGecko-hosted images
 * (newer coin logos, news thumbnails) don't send CORS headers, so the browser can't
 * embed them into a canvas. Only CoinGecko image hosts are allowed, and only images
 * are passed through, so this can't be used as an open proxy.
 */
const ALLOWED_HOSTS = PROXY_IMAGE_HOSTS;
const MAX_BYTES = 5 * 1024 * 1024;

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("url");
  let target: URL;
  try {
    target = new URL(raw ?? "");
  } catch {
    return new Response("Bad url", { status: 400 });
  }
  if (target.protocol !== "https:" || !ALLOWED_HOSTS.has(target.hostname)) {
    return new Response("Host not allowed", { status: 403 });
  }
  const upstream = await fetch(target, { headers: { accept: "image/*" }, cache: "force-cache" });
  const type = upstream.headers.get("content-type") ?? "";
  if (!upstream.ok || !type.startsWith("image/")) {
    return new Response("Not an image", { status: 502 });
  }
  const body = await upstream.arrayBuffer();
  if (body.byteLength > MAX_BYTES) return new Response("Image too large", { status: 413 });
  return new Response(body, {
    headers: {
      "content-type": type,
      "cache-control": "public, max-age=86400, immutable",
      "x-content-type-options": "nosniff",
    },
  });
}
