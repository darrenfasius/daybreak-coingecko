/**
 * Run ingestion locally:  pnpm ingest [movers|new_pools|narratives ...]
 */
import { listEvents } from "../src/lib/events";
import { ALL_JOBS, runIngest, type IngestJob } from "../src/lib/ingest/run";

const jobs = (process.argv.slice(2) as IngestJob[]).filter((j) => ALL_JOBS.includes(j));
const result = await runIngest(jobs.length ? jobs : ALL_JOBS);
console.log(JSON.stringify(result, null, 2));

const top = await listEvents({ sinceMs: Date.parse(result.startedAt), limit: 200 });
top.sort((a, b) => b.score - a.score);
console.log(`\nTop events this run (${top.length} stored):`);
for (const e of top.slice(0, 12)) {
  console.log(`\n[${e.score}] ${e.kind.padEnd(9)} ${e.title} ${e.symbol ? `(${e.symbol})` : ""}`);
  for (const r of e.reasons) console.log(`      - ${r.text}`);
}
