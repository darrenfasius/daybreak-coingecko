"use client";

import { useRef, useState, useSyncExternalStore } from "react";
import { canCopyImages, renderShareImage, SHARE_IGNORE_ATTR } from "@/lib/share/capture";

type State = "idle" | "working" | "copied" | "downloaded" | "error";

const todayLabel = () => new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });

/**
 * Copy-as-image and download-as-image for the card this sits in (the closest
 * <section> or [data-share-card]). The buttons themselves are left out of the image.
 */
const noSubscribe = () => () => {};

export function ShareButtons({ name }: { name: string }) {
  const ref = useRef<HTMLDivElement>(null);
  // Clipboard image support is browser-only: false on the server, real value after hydration.
  const canCopy = useSyncExternalStore(noSubscribe, canCopyImages, () => false);
  const [state, setState] = useState<State>("idle");
  const [message, setMessage] = useState<string | null>(null);

  const target = () => ref.current?.closest<HTMLElement>("[data-share-card], section") ?? null;
  const flash = (s: State, msg: string | null = null) => {
    setState(s);
    setMessage(msg);
    window.setTimeout(() => {
      setState("idle");
      setMessage(null);
    }, 2200);
  };
  const fileName = `daybreak-${name.toLowerCase().replace(/[^a-z0-9]+/g, "-")}-${new Date().toISOString().slice(0, 10)}.png`;

  function download(blob: Blob) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = fileName;
    a.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  async function onDownload() {
    const el = target();
    if (!el || state === "working") return;
    setState("working");
    try {
      download(await renderShareImage(el, todayLabel()));
      flash("downloaded");
    } catch (e) {
      flash("error", e instanceof Error ? e.message : "Couldn't create the image");
    }
  }

  async function onCopy() {
    const el = target();
    if (!el || state === "working") return;
    setState("working");
    const blob = renderShareImage(el, todayLabel());
    try {
      // Pass the promise straight to ClipboardItem: Safari only allows clipboard writes
      // that start synchronously inside the click.
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      flash("copied");
    } catch {
      // Clipboard refused (permissions, unsupported): fall back to a download.
      try {
        download(await blob);
        flash("downloaded", "Copy isn't allowed here, so it was downloaded instead");
      } catch (e) {
        flash("error", e instanceof Error ? e.message : "Couldn't create the image");
      }
    }
  }

  const btn = "inline-flex size-8 items-center justify-center rounded-lg border border-line text-text-3 transition-colors hover:border-line-strong hover:text-text disabled:opacity-50";
  return (
    <div ref={ref} {...{ [SHARE_IGNORE_ATTR]: "" }} className="relative flex shrink-0 items-center gap-1.5">
      {canCopy && (
        <button type="button" className={btn} onClick={onCopy} disabled={state === "working"} aria-label={`Copy ${name} as image`} title="Copy as image">
          {state === "copied" ? <IconCheck /> : state === "working" ? <IconSpinner /> : <IconCopy />}
        </button>
      )}
      <button type="button" className={btn} onClick={onDownload} disabled={state === "working"} aria-label={`Download ${name} as image`} title="Download as image">
        {state === "downloaded" ? <IconCheck /> : <IconDownload />}
      </button>
      <span role="status" aria-live="polite" className="pointer-events-none absolute right-0 top-full z-10 mt-1.5 whitespace-nowrap">
        {(state === "copied" || state === "downloaded" || state === "error") && (
          <span className={`rounded-md border px-2 py-1 text-[11px] shadow-lg ${state === "error" ? "border-down/40 bg-surface-3 text-down" : "border-line-strong bg-surface-3 text-text"}`}>
            {message ?? (state === "copied" ? "Copied. Paste it into X or anywhere" : "Image downloaded")}
          </span>
        )}
      </span>
    </div>
  );
}

const svg = { width: 15, height: 15, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.8, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
function IconCopy() {
  return (
    <svg {...svg}>
      <rect x="8" y="8" width="12" height="12" rx="2.5" />
      <path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" />
    </svg>
  );
}
function IconDownload() {
  return (
    <svg {...svg}>
      <path d="M12 4v11M7 10l5 5 5-5M5 20h14" />
    </svg>
  );
}
function IconCheck() {
  return (
    <svg {...svg} stroke="var(--up)">
      <path d="M5 12.5 10 17 19 7" />
    </svg>
  );
}
function IconSpinner() {
  return (
    <svg {...svg} className="animate-spin">
      <path d="M12 3a9 9 0 1 0 9 9" />
    </svg>
  );
}
