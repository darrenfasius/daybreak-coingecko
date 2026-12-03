/** Formatting helpers shared by reasons, UI and video templates. */

export function formatUsd(n: number, opts: { compact?: boolean } = {}): string {
  if (!Number.isFinite(n)) return "n/a";
  const compact = opts.compact ?? true;
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (compact && abs >= 1e12) return `${sign}$${trim(abs / 1e12)}T`;
  if (compact && abs >= 1e9) return `${sign}$${trim(abs / 1e9)}B`;
  if (compact && abs >= 1e6) return `${sign}$${trim(abs / 1e6)}M`;
  if (compact && abs >= 1e3) return `${sign}$${trim(abs / 1e3)}k`;
  if (abs >= 1) {
    const cents = Math.round(abs * 100) % 100 !== 0;
    return `${sign}$${abs.toLocaleString("en-US", { minimumFractionDigits: cents ? 2 : 0, maximumFractionDigits: cents ? 2 : 0 })}`;
  }
  if (abs === 0) return "$0";
  return `${sign}$${formatSmall(abs)}`;
}

/** Price formatting that keeps significant digits for micro-cap tokens. */
export function formatPrice(n: number): string {
  if (!Number.isFinite(n)) return "n/a";
  if (n >= 1) return `$${n.toLocaleString("en-US", { maximumFractionDigits: n >= 1000 ? 0 : 4 })}`;
  return `$${formatSmall(n)}`;
}

function formatSmall(n: number): string {
  // 4 significant digits, no scientific notation
  const digits = Math.max(2, Math.ceil(-Math.log10(n)) + 3);
  return n.toFixed(Math.min(digits, 12)).replace(/0+$/, "").replace(/\.$/, "");
}

function trim(n: number): string {
  return n >= 100 ? n.toFixed(0) : n >= 10 ? n.toFixed(1).replace(/\.0$/, "") : n.toFixed(2).replace(/\.?0+$/, "");
}

export function formatPct(n: number, opts: { signed?: boolean; digits?: number } = {}): string {
  if (!Number.isFinite(n)) return "n/a";
  const signed = opts.signed ?? true;
  const abs = Math.abs(n);
  const digits = opts.digits ?? (abs >= 100 ? 0 : 1);
  const s = abs.toFixed(digits);
  if (Number(s) === 0) return `${(0).toFixed(digits)}%`;
  return `${signed ? (n > 0 ? "+" : n < 0 ? "-" : "") : n < 0 ? "-" : ""}${s}%`;
}

export function formatMultiple(n: number): string {
  if (!Number.isFinite(n)) return "n/a";
  return `${n >= 10 ? n.toFixed(0) : n.toFixed(1)}x`;
}

export function formatSigma(z: number): string {
  return `${Math.abs(z).toFixed(1)}σ`;
}

export function formatHours(h: number): string {
  if (h < 1) return `${Math.round(h * 60)}m`;
  if (h < 48) return `${Math.round(h)}h`;
  return `${Math.round(h / 24)}d`;
}

/** "+$1.2B" / "-$340M" */
export function formatSignedUsd(n: number): string {
  if (!Number.isFinite(n)) return "n/a";
  const s = formatUsd(Math.abs(n));
  return `${n > 0 ? "+" : n < 0 ? "-" : ""}${s}`;
}

/** Tooltip time: "2 Dec, 14:00 UTC" (or "2 Dec" for daily data). */
export function formatTimeUtc(ms: number, opts: { time?: boolean } = {}): string {
  const d = new Date(ms);
  const day = d.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
  if (opts.time === false) return day;
  return `${day}, ${d.toISOString().slice(11, 16)} UTC`;
}

/** "5m ago", "3h ago", "2d ago", "5mo ago", "2y ago" */
export function formatAgo(ms: number, now = Date.now()): string {
  const s = Math.max(0, (now - ms) / 1000);
  const days = s / 86400;
  if (s < 60) return "just now";
  if (s < 3600) return `${Math.floor(s / 60)}m ago`;
  if (s < 86400) return `${Math.floor(s / 3600)}h ago`;
  if (days < 60) return `${Math.floor(days)}d ago`;
  if (days < 730) return `${Math.floor(days / 30.44)}mo ago`;
  return `${Math.floor(days / 365.25)}y ago`;
}
