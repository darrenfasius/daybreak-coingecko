/**
 * Live check of the coin page loader:
 *   pnpm check:coin [coin-id ...]
 */
import { getCoinPage } from "../src/lib/market/data/coin";

const ids = process.argv.slice(2).length ? process.argv.slice(2) : ["jupiter-exchange-solana", "bonk", "chainlink", "bitcoin"];
let failed = 0;
for (const id of ids) {
  const t = Date.now();
  try {
    const c = await getCoinPage(id);
    console.log(`\n${c.symbol} (${id}) ${Date.now() - t}ms onchain=${c.onchain ? `${c.onchain.network}` : "none"} rank=${c.rank}`);
    for (const l of c.takeaways) console.log(`   [${l.topic}] ${l.text}`);
    for (const x of [c.whales, c.traders, c.liquidity, c.lockedSupply]) if (x) console.log(`   · ${x.text}`);
    console.log(
      `   holders now=${c.holders?.now ?? "-"} 7d=${c.holders?.change7dPct?.toFixed(2) ?? "-"} 30d=${c.holders?.change30dPct?.toFixed(2) ?? "-"} top10=${c.holders?.top10Share?.toFixed(3) ?? "-"} | OI=${c.openInterest ? Math.round(c.openInterest.usd) : "-"} | insights=${c.insights.length} news=${c.news.length} | vsBtc=${Object.keys(c.vsBtc).join(",")}`,
    );
  } catch (e) {
    failed++;
    console.log(`${id} ERROR ${(e as Error).message}`);
  }
}
process.exit(failed ? 1 : 0);
