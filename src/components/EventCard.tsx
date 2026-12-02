import type { SignalEvent } from "@/lib/events";
import { formatPct, formatPrice, formatUsd } from "@/lib/format";
import { tokens as t } from "@/lib/design/tokens";
import { Attribution } from "./Attribution";

const KIND_LABEL = { mover: "Mover", new_pool: "New pool", narrative: "Narrative" } as const;
const KIND_BG = { mover: "bg-sky-soft", new_pool: "bg-mint-soft", narrative: "bg-lavender-soft" } as const;

export function ScoreBadge({ score }: { score: number }) {
  const bg = score >= 85 ? t.sun : score >= 65 ? t.mint : t.skySoft;
  return (
    <div
      className="flex size-14 shrink-0 flex-col items-center justify-center rounded-full border-[3px] border-ink font-num leading-none shadow-ink-sm"
      style={{ background: bg }}
      title="Surprise Score (0–100)"
    >
      <span className="text-lg font-bold">{score}</span>
      <span className="text-[9px] font-bold uppercase tracking-wide">score</span>
    </div>
  );
}

function Sparkline({ values, up }: { values: number[]; up: boolean }) {
  if (values.length < 2) return null;
  const w = 280;
  const h = 64;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 6 - ((v - min) / (max - min || 1)) * (h - 12)]);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="h-16 w-full" preserveAspectRatio="none" aria-hidden>
      <path d={`${d} L${w},${h} L0,${h} Z`} fill={up ? t.mintSoft : t.roseSoft} />
      <path d={d} fill="none" stroke={t.ink} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

function Headline({ e }: { e: SignalEvent }) {
  const d = e.data as Record<string, number>;
  if (e.kind === "mover")
    return (
      <p className="font-num text-sm font-bold">
        {formatPrice(d.priceUsd)}{" "}
        <span className="rounded px-1" style={{ background: d.changePct >= 0 ? t.mintSoft : t.roseSoft }}>
          {formatPct(d.changePct)} / {d.windowHours}h
        </span>
      </p>
    );
  if (e.kind === "new_pool")
    return (
      <p className="font-num text-sm font-bold">
        {formatUsd(d.reserveUsd)} liquidity · {formatUsd(d.volumeH6)} 6h vol
      </p>
    );
  return (
    <p className="font-num text-sm font-bold">
      {formatUsd(d.marketCapUsd)} · {formatPct(d.weekRelPct)} vs SOL (7d)
    </p>
  );
}

export function EventCard({ e }: { e: SignalEvent }) {
  const data = e.data as Record<string, unknown>;
  const spark =
    e.kind === "mover"
      ? (data.sparkline as { c: number }[]).map((p) => p.c)
      : e.kind === "narrative"
        ? (data.relIndex as number[])
        : (data.holders as { holders: number }[]).map((h) => h.holders);
  const unverified = e.kind === "mover" && !data.coingeckoId;
  return (
    <article className="sticker sticker-hover flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        {e.imageUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={e.imageUrl} alt="" className="size-12 shrink-0 rounded-full border-[3px] border-ink bg-card object-cover" />
        ) : (
          <div className="flex size-12 shrink-0 items-center justify-center rounded-full border-[3px] border-ink bg-lavender font-display text-lg font-bold">
            {(e.symbol ?? e.title).slice(0, 2)}
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`chip ${KIND_BG[e.kind]}`}>{KIND_LABEL[e.kind]}</span>
            {unverified && <span className="chip bg-rose-soft" title="This token has no CoinGecko coin listing">Unlisted token</span>}
          </div>
          <h3 className="mt-1 truncate font-display text-xl font-bold leading-tight">
            {e.title} {e.symbol && e.kind !== "narrative" && <span className="text-ink-2">${e.symbol}</span>}
          </h3>
          <Headline e={e} />
        </div>
        <ScoreBadge score={e.score} />
      </div>
      {spark.length > 1 && <Sparkline values={spark} up={e.direction !== "down"} />}
      <div className="rounded-md border-2 border-ink bg-sky-soft p-3">
        <p className="font-display text-sm font-semibold">Why this fired</p>
        <ul className="mt-1 space-y-1 text-sm font-bold text-ink-2">
          {e.reasons.map((r) => (
            <li key={r.code} className="flex gap-2">
              <span aria-hidden className="mt-1.5 size-2 shrink-0 rounded-full border-2 border-ink bg-sun" />
              <span>{r.text}</span>
            </li>
          ))}
        </ul>
      </div>
      <div className="flex items-center justify-between text-xs font-bold text-ink-3">
        <time dateTime={new Date(e.detectedAt).toISOString()}>
          {new Date(e.detectedAt).toUTCString().slice(5, 22)} UTC
        </time>
        <Attribution className="!text-xs" />
      </div>
    </article>
  );
}
