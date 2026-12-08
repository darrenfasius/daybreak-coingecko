"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { CoinBriefing } from "@/video/CoinBriefing";
import { COIN_TOPIC_LABEL, COIN_TOPICS, coinVideoDuration, type CoinTopic, type CoinVideoData } from "@/video/coin-schema";
import { CoinSearchPanel } from "../search/CoinSearchPanel";
import { CoinIcon } from "../ui/CoinIcon";
import { CoinLink } from "../ui/CoinLink";
import { setChoices, useChoices } from "./choices";
import { VideoStudio } from "./VideoStudio";

function CoinPicker({ onPicked, autoFocus = false }: { onPicked?: () => void; autoFocus?: boolean }) {
  const router = useRouter();
  return (
    <CoinSearchPanel
      variant="widget"
      autoFocus={autoFocus}
      onSelect={(h) => {
        onPicked?.();
        router.push(`/briefing?coin=${encodeURIComponent(h.id)}`, { scroll: false });
      }}
    />
  );
}

export function CoinStudioEmpty({ error }: { error?: string }) {
  return (
    <div className="card mx-auto max-w-2xl p-5 sm:p-6">
      <p className="eyebrow">Pick a coin</p>
      <h2 className="mt-1.5 text-lg font-medium text-text">Which coin should the video be about?</h2>
      <p className="mt-1 text-sm text-text-2">Price, holder trend, who owns the supply, how it did against Bitcoin, futures bets, CoinGecko&apos;s AI insight and the latest news.</p>
      {error && <p className="mt-3 text-sm text-down">{error}</p>}
      <div className="mt-5">
        <CoinPicker />
      </div>
    </div>
  );
}

export function CoinStudio({ data }: { data: CoinVideoData }) {
  const choices = useChoices();
  const [topics, setTopics] = useState<CoinTopic[]>([...COIN_TOPICS]);
  const [changing, setChanging] = useState(false);
  const { format, sound } = choices;

  return (
    <VideoStudio
      id="daybreak-coin"
      component={CoinBriefing}
      inputProps={{ data, topics, format, sound }}
      duration={coinVideoDuration(data, topics)}
      format={format}
      onFormat={(f) => setChoices({ ...choices, format: f })}
      sound={sound}
      onSound={(s) => setChoices({ ...choices, sound: s })}
      topics={COIN_TOPICS.map((t) => ({ key: t, label: COIN_TOPIC_LABEL[t], on: topics.includes(t), missing: data[t] === null, emptyNote: "No data for this coin from CoinGecko" }))}
      onToggle={(t) => setTopics((cur) => (cur.includes(t) ? cur.filter((x) => x !== t) : [...cur, t]))}
      fileName={`daybreak-${data.symbol.toLowerCase()}-${new Date(data.generatedAt).toISOString().slice(0, 10)}-${format}.mp4`}
      before={
        <div>
          <p className="eyebrow">Coin</p>
          <div className="mt-3 flex items-center gap-3 rounded-xl border border-line bg-surface/60 p-3">
            <CoinLink id={data.id} className="shrink-0 rounded-full" decorative>
              <CoinIcon src={data.image} symbol={data.symbol} size={36} />
            </CoinLink>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-text">
                <CoinLink id={data.id}>{data.name}</CoinLink>
              </p>
              <p className="num text-[11px] text-text-3">
                {data.symbol}
                {data.rank ? ` · #${data.rank}` : ""}
              </p>
            </div>
            <button type="button" onClick={() => setChanging((c) => !c)} className="rounded-md border border-line px-2 py-1 text-xs text-text-2 hover:border-line-strong hover:text-text">
              {changing ? "Cancel" : "Change"}
            </button>
          </div>
          {changing && (
            <div className="mt-3">
              <CoinPicker autoFocus onPicked={() => setChanging(false)} />
            </div>
          )}
          <Link href={`/coin/${encodeURIComponent(data.id)}`} className="mt-2 inline-block text-xs text-text-3 underline decoration-line-strong underline-offset-2 hover:text-text">
            Open the {data.symbol} page
          </Link>
        </div>
      }
    />
  );
}
