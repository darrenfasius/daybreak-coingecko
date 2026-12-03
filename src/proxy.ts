import { NextResponse, type NextRequest } from "next/server";
import { clientId, consume, ruleFor } from "./lib/rate-limit";

export async function proxy(request: NextRequest) {
  const rule = ruleFor(request.nextUrl.pathname, request.nextUrl.searchParams);
  if (!rule) return NextResponse.next();
  let verdict: Awaited<ReturnType<typeof consume>>;
  try {
    verdict = await consume(rule, clientId(request.headers));
  } catch (e) {
    console.error("[rate-limit] check failed, allowing request:", e);
    return NextResponse.next();
  }
  if (verdict.allowed) return NextResponse.next();
  const headers = { "retry-after": String(verdict.retryAfterSec), "cache-control": "no-store" };
  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "Too many requests. Please wait a moment and try again." }, { status: 429, headers });
  }
  return new NextResponse(
    `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Slow down · Daybreak</title></head><body style="margin:0;min-height:100vh;display:grid;place-items:center;background:#07080a;color:#e8ecf1;font-family:system-ui,sans-serif"><main style="max-width:28rem;padding:2rem;text-align:center"><h1 style="font-weight:500;font-size:1.5rem">Too many requests</h1><p style="color:#9aa4b2;line-height:1.6">You've opened a lot of pages in a short time. Please wait ${verdict.retryAfterSec} seconds and try again.</p><p><a href="/" style="color:#4da3ff">Back to Today</a></p></main></body></html>`,
    { status: 429, headers: { ...headers, "content-type": "text/html; charset=utf-8" } },
  );
}

export const config = {
  matcher: ["/api/search", "/api/img", "/coin/:path*", "/briefing", "/wallet"],
};
