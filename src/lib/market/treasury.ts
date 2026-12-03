import { httpUrl } from "../safe-url";

export interface HoldingTx {
  date: number;
  type: string;
  holding_net_change: number;
  source_url?: string | null;
}

export type HoldingStatus = "added" | "reduced" | "unchanged" | "unknown";

export interface HoldingChange {
  status: HoldingStatus;
  net: number;
  windowDays: number;
  last: { date: number; change: number; type: string; sourceUrl: string | null } | null;
}

const DAY = 86_400_000;

export function summarizeHoldingChange(txs: readonly HoldingTx[], now: number, windowDays = 30): HoldingChange {
  if (txs.length === 0) return { status: "unknown", net: 0, windowDays, last: null };
  const sorted = [...txs].sort((a, b) => b.date - a.date);
  const since = now - windowDays * DAY;
  const net = sorted.filter((t) => t.date >= since && t.date <= now).reduce((s, t) => s + t.holding_net_change, 0);
  const l = sorted[0];
  return {
    status: net > 0 ? "added" : net < 0 ? "reduced" : "unchanged",
    net,
    windowDays,
    last: { date: l.date, change: l.holding_net_change, type: l.type, sourceUrl: httpUrl(l.source_url) },
  };
}

export function matchEntity(holder: { name: string; symbol?: string | null }, entities: readonly { id: string; name: string; symbol?: string | null }[]): string | null {
  const sym = holder.symbol?.trim().toUpperCase();
  if (sym) {
    const bySymbol = entities.find((e) => e.symbol?.trim().toUpperCase() === sym);
    if (bySymbol) return bySymbol.id;
  }
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const byName = entities.find((e) => norm(e.name) === norm(holder.name));
  return byName?.id ?? null;
}
