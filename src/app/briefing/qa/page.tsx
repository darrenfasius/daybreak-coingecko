import { notFound } from "next/navigation";
import { SceneGrid } from "@/components/briefing/SceneGrid";
import { serverNow } from "@/lib/clock";
import { getBriefingData } from "@/lib/market/data/briefing";
import { FORMATS, type Format } from "@/video/schema";

export const dynamic = "force-dynamic";

/** Development-only: every scene of today's briefing in one format. /briefing/qa?format=square */
export default async function BriefingQaPage({ searchParams }: PageProps<"/briefing/qa">) {
  if (process.env.NODE_ENV === "production") notFound();
  const { format: f } = await searchParams;
  const format: Format = typeof f === "string" && f in FORMATS ? (f as Format) : "landscape";
  const data = await getBriefingData(serverNow());
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-lg">
        Briefing QA · {FORMATS[format].label}
      </h1>
      <SceneGrid data={data} format={format} />
    </div>
  );
}
