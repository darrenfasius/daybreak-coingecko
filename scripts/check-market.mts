import { getAssetDetail, getOverview, getTicker } from "../src/lib/market/data/overview";
import { getFlows } from "../src/lib/market/data/flows";
import {
  getInsightsAndNews,
  getLeverage,
  getMovers,
  getNewlyListed,
  getSentiment,
  getTradfi,
  getTreasuries,
  getTrendingSearches,
} from "../src/lib/market/data/sections";
import { stats } from "../src/lib/coingecko/client";

const f = (n: number, d = 2) => (Number.isFinite(n) ? n.toFixed(d) : String(n));
const B = (n: number) => `$${f(n / 1e9, 1)}B`;
let failed = 0;

async function check<T>(name: string, fn: () => Promise<T>, show: (x: T) => string) {
  const t = Date.now();
  const c0 = stats.calls;
  try {
    const x = await fn();
    console.log(`✓ ${name.padEnd(12)} ${String(Date.now() - t).padStart(6)}ms ${String(stats.calls - c0).padStart(4)} calls  ${show(x)}`);
  } catch (e) {
    failed++;
    console.log(`✗ ${name.padEnd(12)} ${e instanceof Error ? e.stack : e}`);
  }
}

await check("overview", getOverview, (o) => `mcap ${B(o.totalMarketCap)} 1D ${f(o.change["1D"]?.pct ?? NaN)}% 1W ${f(o.change["1W"]?.pct ?? NaN)}% 1M ${f(o.change["1M"]?.pct ?? NaN)}% btcDom ${f(o.dominance.btc)}% pts ${o.chart["1D"].length}/${o.chart["1W"].length}/${o.chart["1M"].length}`);
await check("bitcoin", () => getAssetDetail("bitcoin"), (a) => `$${f(a.price, 0)} 1D ${f(a.change["1D"]?.pct ?? NaN)}% 1W ${f(a.change["1W"]?.pct ?? NaN)}% 1M ${f(a.change["1M"]?.pct ?? NaN)}% pts ${a.chart["1D"].length}/${a.chart["1W"].length}/${a.chart["1M"].length}`);
await check("ticker", getTicker, (t) => `${t.length} coins: ${t.slice(0, 5).map((x) => x.symbol).join(" ")}`);
await check("sentiment", getSentiment, (s) => (s ? `${s.value} ${s.label} | ${s.summary} | hist ${s.history.length}` : "null"));
await check("leverage", getLeverage, (l) => `OI ${B(l.total)} 24h ${f(l.change24hPct)}% funding ${f(l.weightedFunding, 4)}% "${l.headline.headline}" | ${l.fundingText}`);
await check("movers", getMovers, (m) => `1D top ${m["1D"].gainers[0]?.symbol} ${f(m["1D"].gainers[0]?.changePct ?? NaN)}% / ${m["1D"].losers[0]?.symbol} ${f(m["1D"].losers[0]?.changePct ?? NaN)}% · 1W ${m["1W"].gainers.length}g · 1M ${m["1M"].gainers.length}g`);
await check("new coins", () => getNewlyListed(), (n) => `${n.length}: ${n.slice(0, 4).map((c) => `${c.symbol}(${Math.round((Date.now() - c.listedAt) / 3.6e6)}h)`).join(" ")}`);
await check("insights", getInsightsAndNews, (x) => `${x.insights.length} insights (${x.insights.filter((i) => i.coins.length).length} with coins), ${x.news.length} news (${x.news.filter((n) => n.image).length} with images)`);
await check("trending", getTrendingSearches, (t) => `coins ${t.coins.slice(0, 4).map((c) => c.symbol).join(" ")} | cats ${t.categories.slice(0, 3).map((c) => c.name).join(", ")}`);
await check("treasuries", getTreasuries, (t) => t.map((x) => `${x.symbol} ${B(x.totalValueUsd)} top ${x.companies[0]?.name} pnl ${x.companies[0]?.pnlPct == null ? "n/a" : `${f(x.companies[0].pnlPct, 1)}%`}`).join(" | "));
await check("tradfi", getTradfi, (t) => t.map((a) => `${a.label} ${f(a.change["1W"] ?? NaN, 1)}%`).join(" · "));
const showFlows = (fl: Awaited<ReturnType<typeof getFlows>>) =>
  "\n" +
  fl.buckets
    .map(
      (b) =>
        `    ${b.label.padEnd(18)} cap ${B(b.marketCap).padStart(9)} share ${f(b.share.now * 100, 1).padStart(5)}%  1D ${B(b.change["1D"]?.abs ?? NaN).padStart(8)}  1W ${B(b.change["1W"]?.abs ?? NaN).padStart(8)}  1M ${B(b.change["1M"]?.abs ?? NaN).padStart(8)}  vol ${(b.volumeShare === null ? "  n/a" : f(b.volumeShare * 100, 1)).padStart(5)}%  members ${b.members.length}${b.excluded.length ? `  EXCLUDED ${b.excluded.map((e) => `${e.symbol}: ${e.reason}`).join("; ")}` : ""}`,
    )
    .join("\n") +
  `\n    TOTAL tracked ${B(fl.total.marketCap)} 1D ${f(fl.total.change["1D"]?.pct ?? NaN)}%`;
await check("flows", () => getFlows("main"), showFlows);
await check("top 20 narratives", () => getFlows("top20"), (fl) =>
  showFlows(fl) +
  "\n" +
  fl.buckets.map((b) => `    ${b.label}: ${b.members.map((m) => m.symbol).join(" ")}`).join("\n"),
);

console.log(`\n${failed ? `${failed} FAILED` : "all sections OK"} · ${stats.calls} API calls · ${stats.cacheHits} cache hits`);
process.exit(failed ? 1 : 0);
