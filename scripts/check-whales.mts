import { getWhaleWatch } from "../src/lib/market/data/whales";

const t = Date.now();
const w = await getWhaleWatch();
if (!w) {
  console.log("no whale data");
  process.exit(1);
}
console.log(`${Date.now() - t}ms, ${w.rows.length} tokens, trades over $${w.threshold}`);
console.log(w.headline);
for (const r of w.rows) {
  const dex = r.dexVolume24h === null ? "n/a" : `$${Math.round(r.dexVolume24h)}`;
  const trades = r.active ? `buys ${r.buys.count}/$${Math.round(r.buys.usd)}  sells ${r.sells.count}/$${Math.round(r.sells.usd)}  net ${Math.round(r.net)}` : "quiet";
  console.log(`  ${r.symbol.padEnd(8)} DEX volume ${dex.padEnd(12)} ${trades}`);
}
console.log("biggest", w.biggest);
