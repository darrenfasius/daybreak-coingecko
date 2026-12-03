"use client";

import { useEffect, useState } from "react";
import { useSession } from "@/lib/wallet/session-store";
import { Briefing } from "@/video/Briefing";
import { briefingDuration, TOPIC_LABEL, TOPICS, type BriefingData, type Topic } from "@/video/schema";
import { setChoices, useChoices, type Choices } from "./choices";
import { VideoStudio } from "./VideoStudio";

type Sync = "local" | "loading" | "saved" | "error";

async function savePrefs(c: Choices): Promise<boolean> {
  const r = await fetch("/api/prefs", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(c) }).catch(() => null);
  return !!r?.ok;
}

/** Today's market video. Topic and format choices persist (browser, or the signed-in wallet). */
export function BriefingStudio({ data }: { data: BriefingData }) {
  const { topics, format } = useChoices();
  const { address } = useSession();
  const [sync, setSync] = useState<Sync>("local");

  // On sign-in, saved choices on the account win; if there are none yet, this browser's choices are saved.
  useEffect(() => {
    if (!address) return;
    let cancelled = false;
    (async () => {
      setSync("loading");
      const res = await fetch("/api/prefs", { cache: "no-store" }).catch(() => null);
      const body = res?.ok ? ((await res.json()) as { prefs: Choices | null }) : null;
      if (cancelled) return;
      if (!body) return setSync("error");
      if (body.prefs) setChoices(body.prefs);
      else if (!(await savePrefs({ topics, format }))) return setSync("error");
      if (!cancelled) setSync("saved");
    })();
    return () => {
      cancelled = true;
    };
    // Only on sign-in: later changes are saved by update().
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [address]);

  const update = (next: Choices) => {
    setChoices(next);
    if (address) void savePrefs(next).then((ok) => setSync(ok ? "saved" : "error"));
  };

  const date = new Date(data.generatedAt).toISOString().slice(0, 10);
  return (
    <VideoStudio
      id="daybreak-briefing"
      component={Briefing}
      inputProps={{ data, topics, format }}
      duration={briefingDuration(data, topics)}
      format={format}
      onFormat={(f) => update({ topics, format: f })}
      topics={TOPICS.map((t) => ({ key: t, label: TOPIC_LABEL[t], on: topics.includes(t), missing: data[t] === null }))}
      onToggle={(k) => {
        const t = k as Topic;
        update({ format, topics: topics.includes(t) ? topics.filter((x) => x !== t) : [...topics, t] });
      }}
      fileName={`daybreak-${date}-${format}.mp4`}
      notes={
        <p className="text-[11px] text-text-3" role="status">
          {!address
            ? "Choices are saved in this browser. Sign in with a Solana wallet to keep them on your account."
            : sync === "saved"
              ? "Choices saved to your wallet account."
              : sync === "loading"
                ? "Loading your saved choices…"
                : sync === "error"
                  ? "Couldn't sync with your account; choices are kept in this browser."
                  : ""}
        </p>
      }
    />
  );
}
