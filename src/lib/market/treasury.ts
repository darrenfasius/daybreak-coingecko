/**
 * Did a treasury holder add, reduce or hold its position? Built from the holder's
 * disclosed transactions (CoinGecko /public_treasury/{entity}/transaction_history).
 */

export interface HoldingTx {
  date: number; // ms
  type: string;
  holding_net_change: number;
  source_url?: string | null;
}

export type HoldingStatus = "added" | "reduced" | "unchanged" | "unknown";

export interface HoldingChange {
  status: HoldingStatus;
  /** Net change in coins over the window (sum of disclosed changes). */
  net: number;
  windowDays: number;
  /** Most recent disclosed transaction, whatever its age. */
  last: { date: number; change: number; type: string; sourceUrl: string | null } | null;
}

const DAY = 86_400_000;

/**
 * Status over the last `windowDays`:
 *  - added / reduced: the net disclosed change in the window is positive / negative
 *  - unchanged: the holder has a disclosure history, but nothing net in the window
 *  - unknown: no disclosed transactions at all, so we can't say
 */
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
    last: { date: l.date, change: l.holding_net_change, type: l.type, sourceUrl: l.source_url ?? null },
  };
}

/** Matches a holder from the coin holdings list to its entity ID: by ticker, then by name. */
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
