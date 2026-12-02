import { formatPct } from "@/lib/format";

/** Signed % change with direction arrow. Flat moves render neutral. */
export function Delta({ pct, className = "", size = "sm" }: { pct: number | null | undefined; className?: string; size?: "sm" | "md" | "lg" }) {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return <span className={`num text-text-3 ${className}`}>n/a</span>;
  const flat = Math.abs(pct) < 0.05;
  const color = flat ? "text-text-2" : pct > 0 ? "text-up" : "text-down";
  const bg = flat ? "bg-surface-3" : pct > 0 ? "bg-up-soft" : "bg-down-soft";
  const sz = size === "lg" ? "text-base px-2 py-0.5" : size === "md" ? "text-sm px-1.5 py-0.5" : "text-xs px-1.5 py-px";
  return (
    <span className={`num inline-flex items-center gap-0.5 whitespace-nowrap rounded-md ${bg} ${color} ${sz} ${className}`}>
      {!flat && (
        <svg width="8" height="8" viewBox="0 0 8 8" aria-hidden className={pct < 0 ? "rotate-180" : ""}>
          <path d="M4 1.5 7 6H1z" fill="currentColor" />
        </svg>
      )}
      {formatPct(Math.abs(pct), { signed: false })}
      <span className="sr-only">{pct > 0 ? " up" : pct < 0 ? " down" : ""}</span>
    </span>
  );
}

/** Plain colored % text without a pill (for dense tables). */
export function DeltaText({ pct, className = "" }: { pct: number | null | undefined; className?: string }) {
  if (pct === null || pct === undefined || !Number.isFinite(pct)) return <span className={`num text-text-3 ${className}`}>n/a</span>;
  const color = Math.abs(pct) < 0.05 ? "text-text-2" : pct > 0 ? "text-up" : "text-down";
  return <span className={`num ${color} ${className}`}>{formatPct(pct)}</span>;
}
