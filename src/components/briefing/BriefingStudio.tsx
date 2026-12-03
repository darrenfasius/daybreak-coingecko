"use client";

import { Player } from "@remotion/player";
import { canRenderMediaOnWeb, renderMediaOnWeb } from "@remotion/web-renderer";
import { useEffect, useRef, useState } from "react";
import { Briefing } from "@/video/Briefing";
import { briefingDuration, FORMATS, FPS, playableTopics, TOPIC_LABEL, TOPICS, type BriefingData, type Format, type Topic } from "@/video/schema";
import { useSession } from "@/lib/wallet/session-store";
import { setChoices, useChoices, type Choices } from "./choices";

type ExportState =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "rendering"; progress: number }
  | { kind: "done"; url: string; sizeMb: number }
  | { kind: "error"; message: string };

type Sync = "local" | "loading" | "saved" | "error";

async function savePrefs(c: Choices): Promise<boolean> {
  const r = await fetch("/api/prefs", { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify(c) }).catch(() => null);
  return !!r?.ok;
}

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
  const [exp, setExp] = useState<ExportState>({ kind: "idle" });
  const abortRef = useRef<AbortController | null>(null);
  const urlRef = useRef<string | null>(null);

  useEffect(() => () => {
    abortRef.current?.abort();
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
  }, []);

  const playable = playableTopics(data, topics);
  const unavailable = TOPICS.filter((t) => data[t] === null);
  const { width, height } = FORMATS[format];
  const duration = briefingDuration(data, topics);
  const inputProps = { data, topics, format };

  const resetExport = () => {
    abortRef.current?.abort();
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setExp({ kind: "idle" });
  };

  const toggle = (t: Topic) => {
    resetExport();
    update({ format, topics: topics.includes(t) ? topics.filter((x) => x !== t) : [...topics, t] });
  };

  async function exportMp4() {
    resetExport();
    setExp({ kind: "checking" });
    const check = await canRenderMediaOnWeb({ width, height, container: "mp4", videoCodec: "h264", muted: true });
    if (!check.canRender) {
      setExp({ kind: "error", message: check.issues.filter((i) => i.severity === "error").map((i) => i.message).join(" ") || "This browser can't render video. Try a recent Chrome, Edge or Safari." });
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setExp({ kind: "rendering", progress: 0 });
    try {
      const result = await renderMediaOnWeb({
        composition: { component: Briefing, id: "daybreak-briefing", width, height, fps: FPS, durationInFrames: duration, defaultProps: inputProps },
        inputProps,
        container: "mp4",
        videoCodec: check.resolvedVideoCodec ?? "h264",
        muted: true,
        videoBitrate: "high",
        signal: controller.signal,
        // Daybreak is built by an individual, which the Remotion Free License covers (remotion.dev/license).
        licenseKey: "free-license",
        onProgress: (p) => setExp({ kind: "rendering", progress: p.progress }),
      });
      const blob = await result.getBlob();
      const url = URL.createObjectURL(blob);
      urlRef.current = url;
      setExp({ kind: "done", url, sizeMb: blob.size / 1e6 });
    } catch (e) {
      if (controller.signal.aborted) return;
      setExp({ kind: "error", message: e instanceof Error ? e.message : String(e) });
    }
  }

  const fileName = `daybreak-${new Date(data.generatedAt).toISOString().slice(0, 10)}-${format}.mp4`;

  return (
    <div className="grid gap-8 lg:grid-cols-[20rem_1fr]">
      <aside className="space-y-6">
        <div>
          <p className="eyebrow">Topics</p>
          <ul className="mt-3 space-y-1.5">
            {TOPICS.map((t) => {
              const on = topics.includes(t);
              const missing = unavailable.includes(t);
              return (
                <li key={t}>
                  <button
                    type="button"
                    disabled={missing}
                    aria-pressed={on}
                    onClick={() => toggle(t)}
                    className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                      on ? "border-accent/50 bg-accent-soft text-text" : "border-line text-text-2 hover:border-line-strong"
                    }`}
                  >
                    {TOPIC_LABEL[t]}
                    <span className={`flex size-4 items-center justify-center rounded border ${on ? "border-accent bg-accent text-bg" : "border-line-strong"}`}>
                      {on && (
                        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
                          <path d="M2 5.2 4.2 7.4 8 3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                        </svg>
                      )}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
          {unavailable.length > 0 && <p className="mt-2 text-[11px] text-text-3">Greyed out: no data for that topic right now.</p>}
        </div>

        <div>
          <p className="eyebrow">Format</p>
          <div className="mt-3 grid gap-1.5">
            {(Object.keys(FORMATS) as Format[]).map((f) => (
              <button
                key={f}
                type="button"
                aria-pressed={format === f}
                onClick={() => {
                  resetExport();
                  update({ topics, format: f });
                }}
                className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${format === f ? "border-accent/50 bg-accent-soft text-text" : "border-line text-text-2 hover:border-line-strong"}`}
              >
                {FORMATS[f].label}
              </button>
            ))}
          </div>
        </div>

        <div className="card space-y-3 p-4">
          <p className="text-sm text-text-2">
            {playable.length} topic{playable.length === 1 ? "" : "s"} · <span className="num">{(duration / FPS).toFixed(0)}s</span> · {width}×{height}
          </p>
          {exp.kind === "done" ? (
            <div className="space-y-2">
              <a href={exp.url} download={fileName} className="flex w-full items-center justify-center rounded-lg bg-accent px-3 py-2.5 text-sm font-medium text-bg transition-opacity hover:opacity-90">
                Download MP4 · {exp.sizeMb.toFixed(1)} MB
              </a>
              <button type="button" onClick={resetExport} className="w-full text-xs text-text-3 hover:text-text-2">
                Render again
              </button>
            </div>
          ) : exp.kind === "rendering" ? (
            <div className="space-y-2">
              <div className="h-2 overflow-hidden rounded-full bg-surface-3">
                <div className="h-full rounded-full bg-accent transition-[width] duration-300" style={{ width: `${Math.round(exp.progress * 100)}%` }} />
              </div>
              <div className="flex justify-between text-xs text-text-3">
                <span>Rendering in your browser… {Math.round(exp.progress * 100)}%</span>
                <button type="button" onClick={resetExport} className="hover:text-text-2">
                  Cancel
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={exportMp4}
              disabled={playable.length === 0 || exp.kind === "checking"}
              className="flex w-full items-center justify-center rounded-lg bg-accent px-3 py-2.5 text-sm font-medium text-bg transition-opacity hover:opacity-90 disabled:opacity-40"
            >
              {exp.kind === "checking" ? "Checking your browser…" : "Export MP4"}
            </button>
          )}
          {exp.kind === "error" && <p className="text-xs leading-relaxed text-down">{exp.message}</p>}
          <p className="text-[11px] leading-relaxed text-text-3">Rendered on your device; nothing is uploaded. Every number comes from today&apos;s CoinGecko data.</p>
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
        </div>
      </aside>

      <div className="min-w-0">
        <div className="mx-auto overflow-hidden rounded-2xl border border-line bg-bg" style={{ maxWidth: format === "portrait" ? 420 : format === "square" ? 640 : "100%" }}>
          <Player
            key={`${format}-${playable.join(",")}`}
            component={Briefing}
            inputProps={inputProps}
            durationInFrames={duration}
            fps={FPS}
            compositionWidth={width}
            compositionHeight={height}
            style={{ width: "100%", aspectRatio: `${width} / ${height}` }}
            controls
            loop
            autoPlay
            acknowledgeRemotionLicense
          />
        </div>
      </div>
    </div>
  );
}
