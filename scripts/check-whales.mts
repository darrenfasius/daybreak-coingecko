/** Live check of Today's whale watch: pnpm check:whales */
import { getWhaleWatch } from "../src/lib/market/data/whales";

const t = Date.now();
const w = await getWhaleWatch();
if (!w) {
  console.log("no whale data");
  process.exit(1);
}
console.log(`${Date.now() - t}ms checked=${w.checked} rows=${w.rows.length}`);
console.log(w.headline);
for (const r of w.rows) {
  console.log(`  ${r.symbol.padEnd(8)} >$${r.threshold}  buys ${r.buys.count}/$${Math.round(r.buys.usd)}  sells ${r.sells.count}/$${Math.round(r.sells.usd)}  net ${Math.round(r.net)}`);
}
console.log("biggest", w.biggest);
