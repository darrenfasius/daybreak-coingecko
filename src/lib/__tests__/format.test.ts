import { describe, expect, it } from "vitest";
import { formatAgo, formatCompact, formatPct, formatUsd } from "../format";

const now = Date.UTC(2026, 11, 2);
const D = 86_400_000;

describe("formatAgo", () => {
  it("uses the largest sensible unit", () => {
    expect(formatAgo(now - 30_000, now)).toBe("just now");
    expect(formatAgo(now - 5 * 60_000, now)).toBe("5m ago");
    expect(formatAgo(now - 3 * 3_600_000, now)).toBe("3h ago");
    expect(formatAgo(now - 23 * D, now)).toBe("23d ago");
    expect(formatAgo(now - 155 * D, now)).toBe("5mo ago");
    expect(formatAgo(now - 490 * D, now)).toBe("16mo ago");
    expect(formatAgo(now - 800 * D, now)).toBe("2y ago");
  });
});

describe("formatUsd / formatPct", () => {
  it("formats compact money and signed percentages", () => {
    expect(formatUsd(2.0814e12)).toBe("$2.08T");
    expect(formatUsd(76.6e9)).toBe("$76.6B");
    expect(formatUsd(1.8)).toBe("$1.80");
    expect(formatUsd(90)).toBe("$90");
    expect(formatUsd(-12.5)).toBe("-$12.50");
    expect(formatPct(-3.29)).toBe("-3.3%");
    expect(formatPct(0.001)).toBe("0.0%");
  });
});

describe("formatCompact", () => {
  it("scales large counts to k, M, B and T", () => {
    expect(formatCompact(87_995_280_000_000)).toBe("88T");
    expect(formatCompact(21_000_000)).toBe("21M");
    expect(formatCompact(1_234_567_890)).toBe("1.23B");
    expect(formatCompact(950)).toBe("950");
    expect(formatCompact(NaN)).toBe("n/a");
  });
});
