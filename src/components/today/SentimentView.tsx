"use client";

import { BarHistory } from "../charts/BarHistory";
import { bandColor, Gauge } from "../charts/Gauge";
import { SharePart } from "../ui/SharePart";
import { formatTimeUtc } from "@/lib/format";
import type { FearGreed } from "@/lib/market/sentiment";
import type { Period } from "@/lib/market/series";

const CMP: { p: Period; label: string }[] = [
  { p: "1D", label: "Yesterday" },
  { p: "1W", label: "Last week" },
  { p: "1M", label: "Last month" },
];

export function SentimentView({ fg }: { fg: FearGreed }) {
  return (
    <div className="flex flex-col items-center gap-6">
      <Gauge value={fg.value} label={fg.label} size={240} />
      <dl className="grid w-full grid-cols-3 gap-2">
        {CMP.map(({ p, label }) => {
          const c = fg.compare[p];
          return (
            <div key={p} className="rounded-lg border border-line bg-bg/40 px-3 py-2 text-center">
              <dt className="text-[11px] text-text-3">{label}</dt>
              {c ? (
                <dd>
                  <span className="num text-base" style={{ color: bandColor(c.from) }}>
                    {Math.round(c.from)}
                  </span>
                  <span className="block text-[10px] text-text-3">{c.label}</span>
                </dd>
              ) : (
                <dd className="text-xs text-text-3">n/a</dd>
              )}
            </div>
          );
        })}
      </dl>
      <SharePart className="w-full" label={`Fear & Greed history · last 30 days · today ${Math.round(fg.value)}, ${fg.label.toLowerCase()}`} note="0 is extreme fear, 100 is extreme greed.">
        <p className="mb-2 text-[11px] text-text-3">Last 30 days</p>
        <BarHistory
          points={fg.history.slice(-30)}
          colorFor={bandColor}
          formatTime={(t) => formatTimeUtc(t, { time: false })}
          ariaLabel="Fear and greed index, last 30 days"
        />
      </SharePart>
    </div>
  );
}
