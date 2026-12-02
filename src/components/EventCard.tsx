import type { SignalEvent } from "@/lib/events";
import { formatPct, formatPrice, formatUsd } from "@/lib/format";
import { tokens as t } from "@/lib/design/tokens";
import { SourceLink } from "./Attribution";

const KIND_LABEL = { mover: "Mover", new_pool: "New pool", narrative: "Narrative" } as const;
const KIND_BG = { mover: "bg-sky-soft", new_pool: "bg-mint-soft", narrative: "bg-sun-soft" } as const;

export function ScoreBadge({ score, size = 56 }: { score: number; size?: number }) {
  const bg = score >= 85 ? t.sun : score >= 65 ? t.mint : t.skySoft;
  return (
    <div
      className="flex shrink-0 flex-col items-center justify-center rounded-full border-[3px] border-ink font-num leading-none shadow-ink-sm"
      style={{ background: bg, width: size, height: size }}
      title="Surprise Score (0–100): how unusual this is for this asset"
    >
      <span className="font-bold" style={{ fontSize: size * 0.32 }}>
        {score}
      </span>
      {size >= 48 && <span className="text-[9px] font-bold uppercase tracking-wide">score</span>}
    </div>
  );
}

export function Sparkline({ values, up, height = 64 }: { values: number[]; up: boolean; height?: number }) {
  if (values.length < 2) return null;
  const w = 280;
  const h = 64;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const pts = values.map((v, i) => [(i / (values.length - 1)) * w, h - 6 - ((v - min) / (max - min || 1)) * (h - 12)]);
  const d = pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className="w-full" style={{ height }} preserveAspectRatio="none" aria-hidden>
      <path d={`${d} L${w},${h} L0,${h} Z`} fill={up ? t.mintSoft : t.roseSoft} />
      <path d={d} fill="none" stroke={t.ink} strokeWidth={3} strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

export function ChangePill({ pct, suffix }: { pct: number; suffix?: string }) {
  const bg = Math.abs(pct) < 0.5 ? t.skySoft : pct > 0 ? t.mintSoft : t.roseSoft;
  return (
    <span className="whitespace-nowrap rounded-md px-1.5 py-0.5 font-num text-sm font-bold" style={{ background: bg }}>
      {formatPct(pct)}
      {suffix && <span className="text-ink-3"> {suffix}</span>}
    </span>
  );
}

function Headline({ e }: { e: SignalEvent }) {
  const d = e.data as Record<string, number>;
  if (e.kind === "mover")
    return (
      <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-num text-sm font-bold">{formatPrice(d.priceUsd)}</span>
        <ChangePill pct={d.changePct} suffix={`${d.windowHours}h`} />
      </div>
    );
  if (e.kind === "new_pool")
    return (
      <p className="mt-1 font-num text-sm font-bold">
        {formatUsd(d.reserveUsd)} liq · {formatUsd(d.volumeH6)} 6h vol
      </p>
    );
  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
      <span className="font-num text-sm font-bold">{formatUsd(d.marketCapUsd)}</span>
      <ChangePill pct={d.weekRelPct} suffix="7d vs SOL" />
    </div>
  );
}

export function TokenAvatar({ src, label, size = 48 }: { src: string | null; label: string; size?: number }) {
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt=""
      className="shrink-0 rounded-full border-[3px] border-ink bg-card object-cover"
      style={{ width: size, height: size }}
    />
  ) : (
    <div
      className="flex shrink-0 items-center justify-center rounded-full border-[3px] border-ink bg-sky font-display font-bold"
      style={{ width: size, height: size, fontSize: size * 0.36 }}
    >
      {label.slice(0, 2)}
    </div>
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
  const unlisted = e.kind === "mover" && !data.coingeckoId;
  const symbol = e.symbol?.toUpperCase();
  const showSymbol = symbol && e.kind !== "narrative" && symbol !== e.title.toUpperCase();
  const time = new Date(e.detectedAt).toISOString().slice(11, 16);
  return (
    <article className="sticker sticker-hover flex flex-col gap-3 p-4">
      <div className="flex items-start gap-3">
        <TokenAvatar src={e.imageUrl} label={symbol ?? e.title} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className={`chip ${KIND_BG[e.kind]}`}>{KIND_LABEL[e.kind]}</span>
            {unlisted && (
              <span className="chip bg-rose-soft" title="This token has no CoinGecko coin listing">
                Unlisted
              </span>
            )}
          </div>
          <h3 className="mt-1 truncate font-display text-xl font-bold leading-tight">
            {e.title} {showSymbol && <span className="text-ink-2">${symbol}</span>}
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
      <div className="mt-auto flex items-center justify-between text-xs font-bold text-ink-3">
        <time dateTime={new Date(e.detectedAt).toISOString()}>Detected {time} UTC</time>
        <SourceLink />
      </div>
    </article>
  );
}
