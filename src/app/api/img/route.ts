import { PROXY_IMAGE_HOSTS } from "@/lib/images";

const MAX_BYTES = 5 * 1024 * 1024;

async function readCapped(body: ReadableStream<Uint8Array>, max: number): Promise<Uint8Array<ArrayBuffer> | null> {
  const reader = body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let offset = 0;
  for (const c of chunks) {
    out.set(c, offset);
    offset += c.byteLength;
  }
  return out;
}

export async function GET(req: Request) {
  const raw = new URL(req.url).searchParams.get("url");
  let target: URL;
  try {
    target = new URL(raw ?? "");
  } catch {
    return new Response("Bad url", { status: 400 });
  }
  if (target.protocol !== "https:" || !PROXY_IMAGE_HOSTS.has(target.hostname)) {
    return new Response("Host not allowed", { status: 403 });
  }
  let upstream: Response;
  try {
    upstream = await fetch(target, { headers: { accept: "image/*" }, redirect: "error", cache: "force-cache", signal: AbortSignal.timeout(10_000) });
  } catch {
    return new Response("Image unavailable", { status: 502 });
  }
  const type = upstream.headers.get("content-type") ?? "";
  if (!upstream.ok || !type.startsWith("image/") || !upstream.body) {
    return new Response("Not an image", { status: 502 });
  }
  if (Number(upstream.headers.get("content-length") ?? 0) > MAX_BYTES) {
    return new Response("Image too large", { status: 413 });
  }
  const body = await readCapped(upstream.body, MAX_BYTES);
  if (!body) return new Response("Image too large", { status: 413 });
  return new Response(body, {
    headers: {
      "content-type": type,
      "cache-control": "public, max-age=86400, immutable",
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'",
    },
  });
}
