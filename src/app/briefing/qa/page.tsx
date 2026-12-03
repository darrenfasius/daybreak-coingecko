import { notFound } from "next/navigation";
import { CoinSceneGrid, SceneGrid } from "@/components/briefing/SceneGrid";
import { serverNow } from "@/lib/clock";
import { buildCoinVideo } from "@/lib/market/coin-video";
import { getBriefingData } from "@/lib/market/data/briefing";
import { getCoinPage } from "@/lib/market/data/coin";
import { FORMATS, type Format } from "@/video/schema";

export const dynamic = "force-dynamic";

/** Development-only: every scene in one format. /briefing/qa?format=square, add &coin=<id> for a coin video. */
export default async function BriefingQaPage({ searchParams }: PageProps<"/briefing/qa">) {
  if (process.env.NODE_ENV === "production") notFound();
  const { format: f, coin } = await searchParams;
  const format: Format = typeof f === "string" && f in FORMATS ? (f as Format) : "landscape";
  const now = serverNow();
  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-lg">
        {typeof coin === "string" ? `Coin video QA · ${coin}` : "Briefing QA"} · {FORMATS[format].label}
      </h1>
      {typeof coin === "string" ? (
        <CoinSceneGrid data={buildCoinVideo(await getCoinPage(coin), now)} format={format} />
      ) : (
        <SceneGrid data={await getBriefingData(now)} format={format} />
      )}
    </div>
  );
}
