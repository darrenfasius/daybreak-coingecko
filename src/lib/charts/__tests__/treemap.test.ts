import { describe, expect, it } from "vitest";
import { inset, squarify } from "../treemap";

const area = (r: { w: number; h: number }) => r.w * r.h;

describe("squarify", () => {
  const items = [6, 6, 4, 3, 2, 2, 1].map((v, i) => ({ value: v, data: `t${i}` }));
  const bounds = { x: 0, y: 0, w: 600, h: 400 };
  const tiles = squarify(items, bounds);

  it("gives every item a tile whose area is proportional to its value", () => {
    expect(tiles).toHaveLength(items.length);
    const total = items.reduce((a, i) => a + i.value, 0);
    for (const t of tiles) expect(area(t)).toBeCloseTo((t.value / total) * 600 * 400, 6);
  });

  it("fills the bounds exactly with no overlap", () => {
    expect(tiles.reduce((a, t) => a + area(t), 0)).toBeCloseTo(600 * 400, 6);
    for (const t of tiles) {
      expect(t.x).toBeGreaterThanOrEqual(-1e-9);
      expect(t.y).toBeGreaterThanOrEqual(-1e-9);
      expect(t.x + t.w).toBeLessThanOrEqual(600 + 1e-9);
      expect(t.y + t.h).toBeLessThanOrEqual(400 + 1e-9);
    }
    for (let i = 0; i < tiles.length; i++)
      for (let j = i + 1; j < tiles.length; j++) {
        const a = tiles[i];
        const b = tiles[j];
        const ox = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
        const oy = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
        expect(ox > 1e-6 && oy > 1e-6).toBe(false);
      }
  });

  it("keeps tiles reasonably square (the classic example has worst ratio < 3)", () => {
    for (const t of tiles) expect(Math.max(t.w / t.h, t.h / t.w)).toBeLessThan(3);
  });

  it("ignores zero, negative and non-finite values", () => {
    const t = squarify(
      [
        { value: 0, data: "a" },
        { value: -2, data: "b" },
        { value: NaN, data: "c" },
        { value: 5, data: "d" },
      ],
      bounds,
    );
    expect(t.map((x) => x.data)).toEqual(["d"]);
    expect(area(t[0])).toBeCloseTo(600 * 400, 6);
  });

  it("returns nothing for empty bounds", () => {
    expect(squarify(items, { x: 0, y: 0, w: 0, h: 100 })).toEqual([]);
  });
});

describe("inset", () => {
  it("shrinks on all sides without going negative", () => {
    expect(inset({ x: 10, y: 10, w: 100, h: 50 }, 2)).toEqual({ x: 12, y: 12, w: 96, h: 46 });
    expect(inset({ x: 0, y: 0, w: 3, h: 3 }, 2)).toEqual({ x: 2, y: 2, w: 0, h: 0 });
  });
});
