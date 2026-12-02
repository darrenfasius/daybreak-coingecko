import type { Metadata } from "next";
import { BriefingStudio } from "@/components/briefing/BriefingStudio";
import { serverNow } from "@/lib/clock";
import { getBriefingData } from "@/lib/market/data/briefing";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Your briefing",
  description: "Pick the topics you care about and get today's crypto market as a short motion video.",
};

export default async function BriefingPage() {
  const data = await getBriefingData(serverNow());
  return (
    <div className="relative">
      <div className="daybreak-glow" aria-hidden />
      <div className="relative mx-auto w-full max-w-7xl px-4 py-8 sm:px-6 sm:py-10">
        <header className="mb-8 max-w-2xl">
          <p className="eyebrow">Your briefing · {data.date}</p>
          <h1 className="mt-3 text-3xl font-medium tracking-[-0.03em] sm:text-4xl">Today&apos;s market, as a short video</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-text-2">
            Pick the topics you follow and a format. The preview updates instantly; export renders an MP4 right in your browser, ready to post.
          </p>
        </header>
        <BriefingStudio data={data} />
      </div>
    </div>
  );
}
