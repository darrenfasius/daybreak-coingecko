import { describe, expect, it } from "vitest";
import { changeOver, clean, hasContinuousHistory, indexTo100, sumAligned, valueAt, window, type Series } from "../series";

const H = 3_600_000;
const T0 = Date.UTC(2026, 10, 1);

/** Hourly series for `days` days, value = hour index. */
function hourly(days: number, f: (i: number) => number = (i) => i): Series {
  return Array.from({ length: days * 24 + 1 }, (_, i) => [T0 + i * H, f(i)] as [number, number]);
}

describe("series", () => {
  it("clean sorts, dedupes and drops bad values", () => {
    expect(
      clean([
        [3, 1],
        [1, 5],
        [2, NaN],
        [1, 6],
      ]),
    ).toEqual([
      [1, 6],
      [3, 1],
    ]);
  });

  it("valueAt finds the nearest point within tolerance only", () => {
    const s = hourly(2);
    expect(valueAt(s, T0 + 5 * H + 10 * 60_000, H)).toBe(5);
    expect(valueAt(s, T0 + 5 * H + 40 * 60_000, H)).toBe(6);
    expect(valueAt(s, T0 - 3 * H, H)).toBeUndefined();
  });

  it("changeOver compares the latest point with the point one period earlier", () => {
    const s = hourly(31, (i) => 100 + i);
    const latest = 100 + 31 * 24;
    expect(changeOver(s, "1D")).toEqual({ from: latest - 24, to: latest, abs: 24, pct: (24 / (latest - 24)) * 100 });
    expect(changeOver(s, "1W")!.from).toBe(latest - 7 * 24);
    expect(changeOver(s, "1M")!.from).toBe(latest - 30 * 24);
  });

  it("changeOver refuses to compare when history is too short", () => {
    expect(changeOver(hourly(5), "1W")).toBeUndefined();
    expect(changeOver([], "1D")).toBeUndefined();
  });

  it("window starts at exactly the point changeOver compares against", () => {
    const s = hourly(10, (i) => 100 + i);
    for (const p of ["1D", "1W"] as const) {
      const w = window(s, p);
      expect(w[0][1]).toBe(changeOver(s, p)!.from);
      expect(w[w.length - 1]).toEqual(s[s.length - 1]);
    }
  });

  it("an indexed window ends at the same % as changeOver", () => {
    const s = hourly(31, (i) => 100 * Math.exp(0.001 * i + 0.01 * Math.sin(i)));
    const idx = indexTo100(window(s, "1W"));
    expect(idx[idx.length - 1][1] - 100).toBeCloseTo(changeOver(s, "1W")!.pct, 9);
  });

  it("indexTo100 rebases to the first point", () => {
    expect(
      indexTo100([
        [1, 50],
        [2, 75],
      ]),
    ).toEqual([
      [1, 100],
      [2, 150],
    ]);
  });

  it("sumAligned only keeps timestamps every series covers", () => {
    const a = hourly(1, () => 1);
    const b = hourly(1, () => 2).slice(5); // starts 5h later
    const sum = sumAligned(a, [a, b], 30 * 60_000);
    expect(sum[0]).toEqual([T0 + 5 * H, 3]);
    expect(sum.length).toBe(a.length - 5);
  });
});

describe("hasContinuousHistory", () => {
  const now = T0 + 48 * H;
  it("accepts hourly (or denser) history", () => {
    expect(hasContinuousHistory(hourly(2), now)).toBe(true);
    const fiveMin = Array.from({ length: 48 * 12 }, (_, i) => [T0 + i * 5 * 60_000, 1] as [number, number]);
    expect(hasContinuousHistory(fiveMin, now)).toBe(true);
  });
  it("rejects sparse history like 19 points in 48 hours", () => {
    const sparse = Array.from({ length: 19 }, (_, i) => [T0 + i * 2.5 * H, 1] as [number, number]);
    expect(hasContinuousHistory(sparse, now)).toBe(false);
  });
  it("counts slots, not points, so many points in one hour don't pass", () => {
    const burst = Array.from({ length: 200 }, (_, i) => [now - i * 1000, 1] as [number, number]);
    expect(hasContinuousHistory(burst, now)).toBe(false);
  });
});
