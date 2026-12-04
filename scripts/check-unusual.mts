import { getUnusual } from "../src/lib/market/data/unusual";
import { getFlows } from "../src/lib/market/data/flows";
import { dailyChanges, surprise } from "../src/lib/market/unusual";

const u = await getUnusual();
console.log(`checked ${u.checked} series, ${u.items.length} unusual`);
for (const i of u.items) console.log(`  [${i.kind}] ${i.headline}\n      ${i.detail}  (score ${i.score.toFixed(1)})`);

const flows = await getFlows("top20");
console.log("\nper group: today vs usual daily move");
for (const b of flows.buckets) {
  const today = b.id === "stablecoins" ? b.change["1D"]?.abs : b.change["1D"]?.pct;
  const hist = dailyChanges(b.series).slice(1).map((c) => (b.id === "stablecoins" ? c.abs : c.pct));
  const s = today === undefined ? null : surprise(today, hist);
  console.log(`  ${b.label.padEnd(20)} today ${today === undefined ? "n/a" : today.toFixed(2).padStart(14)}  usual ${s ? s.usual.toFixed(2).padStart(14) : "n/a"}  ratio ${s ? s.ratio.toFixed(1) : "n/a"}${s?.record ? "  RECORD" : ""}  days ${hist.length}`);
}
process.exit(0);
