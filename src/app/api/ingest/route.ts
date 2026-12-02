import { ALL_JOBS, runIngest, type IngestJob } from "@/lib/ingest/run";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Scheduled ingestion. Called by the cron workflow (.github/workflows/ingest.yml)
 * or Vercel Cron with `Authorization: Bearer $CRON_SECRET`.
 * Optional ?jobs=movers,new_pools,narratives
 */
async function handle(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  const param = new URL(req.url).searchParams.get("jobs");
  const jobs = param ? (param.split(",").filter((j) => ALL_JOBS.includes(j as IngestJob)) as IngestJob[]) : ALL_JOBS;
  const result = await runIngest(jobs);
  return Response.json(result);
}

export const GET = handle;
export const POST = handle;
