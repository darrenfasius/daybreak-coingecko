"use client";

import { Player } from "@remotion/player";
import { canRenderMediaOnWeb, renderMediaOnWeb } from "@remotion/web-renderer";
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import { FORMATS, FPS, type Format, type Sound } from "@/video/schema";

type ExportState =
  | { kind: "idle" }
  | { kind: "checking" }
  | { kind: "rendering"; progress: number }
  | { kind: "done"; url: string; sizeMb: number }
  | { kind: "error"; message: string };

export interface TopicOption {
  key: string;
  label: string;
  on: boolean;
  /** No data for it right now. */
  missing: boolean;
}

/**
 * Topic + format pickers, live preview and in-browser MP4 export, shared by the
 * market briefing and the coin video. The caller owns the choices; this owns the export.
 */
export function VideoStudio<P extends Record<string, unknown>>({
  id,
  component,
  inputProps,
  duration,
  format,
  onFormat,
  sound,
  onSound,
  topics,
  onToggle,
  fileName,
  before,
  notes,
}: {
  id: string;
  component: ComponentType<P>;
  inputProps: P;
  duration: number;
  format: Format;
  onFormat: (f: Format) => void;
  sound: Sound;
  onSound: (s: Sound) => void;
  topics: TopicOption[];
  onToggle: (key: string) => void;
  fileName: string;
  /** Rendered above the topic list (e.g. the coin picker). */
  before?: ReactNode;
  notes?: ReactNode;
}) {
  const [exp, setExp] = useState<ExportState>({ kind: "idle" });
  const abortRef = useRef<AbortController | null>(null);
  const urlRef = useRef<string | null>(null);
  const { width, height } = FORMATS[format];
  const playable = topics.filter((t) => t.on && !t.missing);

  useEffect(
    () => () => {
      abortRef.current?.abort();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    },
    [],
  );

  const resetExport = () => {
    abortRef.current?.abort();
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setExp({ kind: "idle" });
  };

  // Remounts the preview when what it shows changes. A coin change remounts the whole
  // studio (keyed by the page), which aborts any export through the unmount cleanup.
  const propsKey = JSON.stringify([id, format, sound, playable.map((t) => t.key)]);
  const silent = !sound.music && !sound.effects;

  async function exportMp4() {
    resetExport();
    setExp({ kind: "checking" });
    const check = await canRenderMediaOnWeb({ width, height, container: "mp4", videoCodec: "h264", audioCodec: silent ? null : "aac", muted: silent });
    if (!check.canRender) {
      setExp({ kind: "error", message: check.issues.filter((i) => i.severity === "error").map((i) => i.message).join(" ") || "This browser can't render video. Try a recent Chrome, Edge or Safari." });
      return;
    }
    const controller = new AbortController();
    abortRef.current = controller;
    setExp({ kind: "rendering", progress: 0 });
    try {
      const result = await renderMediaOnWeb({
        composition: { component, id, width, height, fps: FPS, durationInFrames: duration, defaultProps: inputProps },
        inputProps,
        container: "mp4",
        videoCodec: check.resolvedVideoCodec ?? "h264",
        muted: silent,
        audioCodec: silent ? null : (check.resolvedAudioCodec ?? "aac"),
        audioBitrate: "high",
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

  const missing = topics.some((t) => t.missing);

  return (
    <div className="grid gap-8 lg:grid-cols-[20rem_1fr]">
      <aside className="space-y-6">
        {before}
        <div>
          <p className="eyebrow">Topics</p>
          <ul className="mt-3 space-y-1.5">
            {topics.map((t) => (
              <li key={t.key}>
                <button
                  type="button"
                  disabled={t.missing}
                  aria-pressed={t.on}
                  onClick={() => {
                    resetExport();
                    onToggle(t.key);
                  }}
                  className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-left text-sm transition-colors disabled:cursor-not-allowed disabled:opacity-40 ${
                    t.on && !t.missing ? "border-accent/50 bg-accent-soft text-text" : "border-line text-text-2 hover:border-line-strong"
                  }`}
                >
                  {t.label}
                  <span className={`flex size-4 items-center justify-center rounded border ${t.on && !t.missing ? "border-accent bg-accent text-bg" : "border-line-strong"}`}>
                    {t.on && !t.missing && (
                      <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden>
                        <path d="M2 5.2 4.2 7.4 8 3" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
                      </svg>
                    )}
                  </span>
                </button>
              </li>
            ))}
          </ul>
          {missing && <p className="mt-2 text-[11px] text-text-3">Greyed out: no data for that topic right now.</p>}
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
                  onFormat(f);
                }}
                className={`rounded-lg border px-3 py-2 text-left text-sm transition-colors ${format === f ? "border-accent/50 bg-accent-soft text-text" : "border-line text-text-2 hover:border-line-strong"}`}
              >
                {FORMATS[f].label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <p className="eyebrow">Sound</p>
          <div className="mt-3 grid gap-1.5">
            {(
              [
                ["music", "Music"],
                ["effects", "Sound effects"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="switch"
                aria-checked={sound[key]}
                onClick={() => {
                  resetExport();
                  onSound({ ...sound, [key]: !sound[key] });
                }}
                className="flex items-center justify-between rounded-lg border border-line px-3 py-2 text-left text-sm text-text-2 transition-colors hover:border-line-strong"
              >
                {label}
                <span className={`relative h-5 w-9 rounded-full transition-colors ${sound[key] ? "bg-accent" : "bg-surface-3"}`} aria-hidden>
                  <span className={`absolute top-0.5 size-4 rounded-full bg-text transition-transform ${sound[key] ? "translate-x-[18px]" : "translate-x-0.5"}`} />
                </span>
              </button>
            ))}
          </div>
          <p className="mt-2 text-[11px] text-text-3">The preview starts muted; use its volume button to listen.</p>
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
          {notes}
        </div>
      </aside>

      <div className="min-w-0">
        <div className="mx-auto overflow-hidden rounded-2xl border border-line bg-bg" style={{ maxWidth: format === "portrait" ? 420 : format === "square" ? 640 : "100%" }}>
          <Player
            key={propsKey}
            component={component}
            inputProps={inputProps}
            durationInFrames={duration}
            fps={FPS}
            compositionWidth={width}
            compositionHeight={height}
            style={{ width: "100%", aspectRatio: `${width} / ${height}` }}
            controls
            loop
            autoPlay
            initiallyMuted
            showVolumeControls
            acknowledgeRemotionLicense
          />
        </div>
      </div>
    </div>
  );
}
