/** Formatting helpers shared by reasons, UI and video templates. */

export function formatUsd(n: number, opts: { compact?: boolean } = {}): string {
  if (!Number.isFinite(n)) return "n/a";
  const compact = opts.compact ?? true;
  const abs = Math.abs(n);
  const sign = n < 0 ? "-" : "";
  if (compact && abs >= 1e9) return `${sign}$${trim(abs / 1e9)}B`;
  if (compact && abs >= 1e6) return `${sign}$${trim(abs / 1e6)}M`;
  if (compact && abs >= 1e3) return `${sign}$${trim(abs / 1e3)}k`;
  if (abs >= 1) return `${sign}$${abs.toLocaleString("en-US", { maximumFractionDigits: 2 })}`;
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
