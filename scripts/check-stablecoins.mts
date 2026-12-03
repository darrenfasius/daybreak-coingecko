import { getFlows } from "../src/lib/market/data/flows";

const flows = await getFlows();
const b = flows.buckets.find((x) => x.id === "stablecoins");
if (!b) {
  console.log("no stablecoin group");
  process.exit(1);
}
console.log(`total $${Math.round(b.marketCap)}, points ${b.series.length}`);
for (const p of ["1D", "1W", "1M"] as const) console.log(`  ${p}: ${b.change[p] ? `$${Math.round(b.change[p]!.abs)} (${b.change[p]!.pct.toFixed(3)}%)` : "n/a"}`);
for (const m of b.members) console.log(`  ${m.symbol.padEnd(8)} $${Math.round(m.marketCap)}  1D ${m.change["1D"]?.toFixed(3)}%  1W ${m.change["1W"]?.toFixed(3)}%  1M ${m.change["1M"]?.toFixed(3)}%`);
for (const e of b.excluded) console.log(`  excluded ${e.symbol}: ${e.reason}`);
