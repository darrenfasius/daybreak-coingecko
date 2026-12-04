import { getSolanaScreen } from "../src/lib/market/data/solana-screen";

const t = Date.now();
const s = await getSolanaScreen();
console.log(`${Date.now() - t}ms`);
for (const [name, list] of [
  ["New today", s.fresh],
  ["Trending", s.trending],
] as const) {
  if (!list) {
    console.log(`${name}: unavailable`);
    continue;
  }
  console.log(`\n${name}: ${list.summary}${list.unchecked ? ` (${list.unchecked} without token data)` : ""}`);
  for (const k of list.tokens) {
    const age = k.ageHours === null ? "n/a" : `${k.ageHours.toFixed(1)}h`;
    console.log(`  ${k.verdict.padEnd(9)} ${k.symbol.slice(0, 12).padEnd(12)} age ${age.padEnd(7)} liq $${Math.round(k.liquidityUsd ?? 0)} vol $${Math.round(k.volume24hUsd ?? 0)}`);
    for (const c of k.headline) console.log(`      ${c.status}: ${c.text}`);
  }
}
