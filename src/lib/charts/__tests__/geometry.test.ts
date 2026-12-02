import { describe, expect, it } from "vitest";
import { extent, gaugeArc, gaugePoint, linearScale, nearestIndex, niceTicks, project, smoothPath, spreadLabels, type XY } from "../geometry";

describe("geometry", () => {
  it("extent ignores non-finite values and widens a flat range", () => {
    expect(extent([3, NaN, 1, Infinity, 2])).toEqual({ min: 1, max: 3 });
    const flat = extent([5, 5]);
    expect(flat.min).toBeLessThan(5);
    expect(flat.max).toBeGreaterThan(5);
  });

  it("linearScale maps and inverts", () => {
    const s = linearScale({ min: 0, max: 10 }, [0, 200]);
    expect(s(5)).toBe(100);
    expect(s.invert(50)).toBe(2.5);
  });

  it("project puts the first point at x=0, the last at width, and higher values higher up", () => {
    const pts = project(
      [
        [0, 1],
        [10, 3],
      ],
      100,
      50,
      { min: 1, max: 3 },
    );
    expect(pts).toEqual([
      [0, 50],
      [100, 0],
    ]);
  });

  it("smoothPath never overshoots the data range (monotone)", () => {
    const pts: XY[] = [
      [0, 10],
      [10, 10],
      [20, 0],
      [30, 0],
      [40, 10],
    ];
    const nums = smoothPath(pts)
      .replace(/[MC]/g, " ")
      .split(/[ ,]+/)
      .filter(Boolean)
      .map(Number);
    const ys = nums.filter((_, i) => i % 2 === 1);
    expect(Math.min(...ys)).toBeGreaterThanOrEqual(0);
    expect(Math.max(...ys)).toBeLessThanOrEqual(10);
  });

  it("nearestIndex finds the closest x", () => {
    const pts: XY[] = [
      [0, 0],
      [10, 0],
      [20, 0],
    ];
    expect(nearestIndex(pts, 4)).toBe(0);
    expect(nearestIndex(pts, 6)).toBe(1);
    expect(nearestIndex(pts, 99)).toBe(2);
  });

  it("niceTicks uses round steps", () => {
    expect(niceTicks({ min: 0, max: 100 }, 4)).toEqual([0, 25, 50, 75, 100]);
    expect(niceTicks({ min: 58_000, max: 61_300 }, 4)).toEqual([58_000, 59_000, 60_000, 61_000]);
  });

  it("gauge maps 0 to the left, 50 to the top, 100 to the right", () => {
    const [x0, y0] = gaugePoint(0, 100, 100, 80);
    const [x50, y50] = gaugePoint(50, 100, 100, 80);
    const [x100] = gaugePoint(100, 100, 100, 80);
    expect(x0).toBeCloseTo(20);
    expect(y0).toBeCloseTo(100);
    expect(x50).toBeCloseTo(100);
    expect(y50).toBeCloseTo(20);
    expect(x100).toBeCloseTo(180);
    expect(gaugeArc(0, 100, 100, 100, 80)).toMatch(/^M20,100A80,80 0 1 1 180,100$/);
  });
});

describe("spreadLabels", () => {
  it("separates crowded labels, keeps order, stays in bounds", () => {
    const out = spreadLabels([50, 52, 51, 200], 12, 0, 210);
    const sorted = [...out].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i] - sorted[i - 1]).toBeGreaterThanOrEqual(12 - 1e-9);
    expect(out[0]).toBeLessThan(out[2]);
    expect(out[2]).toBeLessThan(out[1]);
    expect(out[3]).toBe(200);
  });
  it("pushes back up when labels would overflow the bottom", () => {
    const out = spreadLabels([95, 96, 97], 10, 0, 100);
    expect(Math.max(...out)).toBeLessThanOrEqual(100);
    expect(Math.min(...out)).toBeCloseTo(80);
  });
  it("leaves well-spaced labels alone", () => {
    expect(spreadLabels([10, 40, 70], 12, 0, 100)).toEqual([10, 40, 70]);
  });
});
