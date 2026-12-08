"use client";

import { Briefing } from "@/video/Briefing";
import { briefingDuration, TOPIC_EMPTY, TOPIC_LABEL, TOPICS, type BriefingData } from "@/video/schema";
import { setChoices, useChoices } from "./choices";
import { VideoStudio } from "./VideoStudio";

export function BriefingStudio({ data }: { data: BriefingData }) {
  const { topics, format, sound } = useChoices();
  const date = new Date(data.generatedAt).toISOString().slice(0, 10);
  return (
    <VideoStudio
      id="daybreak-briefing"
      component={Briefing}
      inputProps={{ data, topics, format, sound }}
      duration={briefingDuration(data, topics)}
      format={format}
      onFormat={(f) => setChoices({ topics, sound, format: f })}
      sound={sound}
      onSound={(s) => setChoices({ topics, format, sound: s })}
      topics={TOPICS.map((t) => ({ key: t, label: TOPIC_LABEL[t], on: topics.includes(t), missing: data[t] === null, emptyNote: TOPIC_EMPTY[t] ?? "Not available from CoinGecko right now" }))}
      onToggle={(t) => setChoices({ format, sound, topics: topics.includes(t) ? topics.filter((x) => x !== t) : [...topics, t] })}
      fileName={`daybreak-${date}-${format}.mp4`}
      notes={<p className="text-[11px] text-text-3">Your topics and format are saved in this browser.</p>}
    />
  );
}
