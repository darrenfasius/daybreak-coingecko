import { describe, expect, it } from "vitest";
import { matchEntity, summarizeHoldingChange } from "../treasury";

const D = 86_400_000;
const now = Date.UTC(2026, 11, 2);

describe("summarizeHoldingChange", () => {
  it("sums disclosed changes inside the window", () => {
    const r = summarizeHoldingChange(
      [
        { date: now - 2 * D, type: "buy", holding_net_change: 1195, source_url: "https://x/8k.pdf" },
        { date: now - 9 * D, type: "buy", holding_net_change: 457 },
        { date: now - 60 * D, type: "buy", holding_net_change: 9999 },
      ],
      now,
    );
    expect(r).toEqual({ status: "added", net: 1652, windowDays: 30, last: { date: now - 2 * D, change: 1195, type: "buy", sourceUrl: "https://x/8k.pdf" } });
  });

  it("reports reductions", () => {
    const r = summarizeHoldingChange([{ date: now - 5 * D, type: "sell", holding_net_change: -704 }], now);
    expect(r.status).toBe("reduced");
    expect(r.net).toBe(-704);
  });

  it("says unchanged when there is history but nothing in the window", () => {
    const r = summarizeHoldingChange([{ date: now - 120 * D, type: "buy", holding_net_change: 1000 }], now);
    expect(r.status).toBe("unchanged");
    expect(r.net).toBe(0);
    expect(r.last?.date).toBe(now - 120 * D);
  });

  it("says unknown when nothing was ever disclosed", () => {
    expect(summarizeHoldingChange([], now)).toEqual({ status: "unknown", net: 0, windowDays: 30, last: null });
  });

  it("ignores future-dated records", () => {
    expect(summarizeHoldingChange([{ date: now + D, type: "buy", holding_net_change: 5 }], now).status).toBe("unchanged");
  });
});

describe("matchEntity", () => {
  const entities = [
    { id: "strategy", name: "Strategy", symbol: "MSTR.US" },
    { id: "united-states", name: "United States", symbol: null },
  ];
  it("matches by ticker first, then by normalised name", () => {
    expect(matchEntity({ name: "Strategy Inc", symbol: "mstr.us" }, entities)).toBe("strategy");
    expect(matchEntity({ name: "United  States", symbol: null }, entities)).toBe("united-states");
    expect(matchEntity({ name: "Nobody", symbol: "NOPE" }, entities)).toBeNull();
  });
});
