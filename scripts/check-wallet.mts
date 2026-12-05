import { lookupAddress } from "../src/lib/market/data/wallet";

const defaults = ["5oNhn2ESFHgg52xiEKBt93cEEnbsoUoekcxXsWpLbHUJ", "GBrURzmtWujJRTA3Bkvo7ZgWuZYLMMwPCwre7BejJXnK", "0x9642b23ed1e01df1092b92641051881a322f5d4e"];
const addresses = process.argv.slice(2).length ? process.argv.slice(2) : defaults;
let failed = 0;

for (const a of addresses) {
  const t = Date.now();
  try {
    const o = await lookupAddress(a);
    if (o.type === "token") {
      console.log(`\n${a.slice(0, 8)} is the ${o.token.symbol} token on ${o.token.network} (${o.token.coingeckoId ?? "not listed"}), not a wallet`);
      continue;
    }
    console.log(`\n${a.slice(0, 8)} ${o.kind} ${Date.now() - t}ms total $${Math.round(o.view.totalUsd)} holdings ${o.view.holdings.length} unavailable=${o.unavailable.join(",") || "-"}`);
    console.log("  ", o.view.summary);
    for (const h of o.view.holdings.slice(0, 4)) {
      console.log(
        `   ${h.symbol.padEnd(8)} $${Math.round(h.valueUsd)} 24h ${h.change24hPct?.toFixed(1)} 7d ${h.change7dPct?.toFixed(1)} holders7d ${h.holdersChange7dPct?.toFixed(2)} lowLiq=${h.lowLiquidity} img=${!!h.image}`,
      );
    }
    for (const h of o.view.hidden) console.log(`   hidden ${h.symbol} $${Math.round(h.valueUsd)}: ${h.reason}`);
    if (o.role) console.log(`   role: ${o.role.kind} ("${o.role.label}", among the largest ${o.role.foundIn} holders)`);
    if (o.bot) console.log(`   bot-like: ${o.bot.trades} trades across ${o.bot.tokens} tokens`);
    console.log("   pnl:", o.pnl ? `realized ${Math.round(o.pnl.realizedUsd)} unrealized ${Math.round(o.pnl.unrealizedUsd)} rows ${o.pnl.rows.length}` : "none");
  } catch (e) {
    failed++;
    console.log(`${a.slice(0, 8)} ERROR ${(e as Error).message}`);
  }
}
process.exit(failed ? 1 : 0);
