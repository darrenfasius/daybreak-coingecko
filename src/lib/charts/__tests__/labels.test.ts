import { describe, expect, it } from "vitest";
import { placeLabels, quadrantDomain } from "../labels";

const bounds = { x: 0, y: 0, w: 400, h: 300 };
const boxOverlap = (a: { x: number; y: number; w: number; h: number }, b: typeof a) =>
  a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;

describe("placeLabels", () => {
  it("places crowded labels without overlapping each other, other points or obstacles", () => {
    const pts = [
      { id: "BTC", x: 150, y: 200, r: 12, text: "BTC", priority: 10 },
      { id: "ETH", x: 160, y: 170, r: 9, text: "ETH", priority: 8 },
      { id: "XRP", x: 165, y: 150, r: 5, text: "XRP", priority: 3 },
      { id: "AVAX", x: 140, y: 180, r: 5, text: "AVAX", priority: 2 },
    ];
    const obstacle = { x: 0, y: 270, w: 120, h: 30 };
    const placed = placeLabels(pts, [obstacle], bounds);
    const entries = [...placed.entries()];
    const boxes = entries.map(([, p]) => p.box);
    for (let i = 0; i < boxes.length; i++) {
      expect(boxOverlap(boxes[i], obstacle)).toBe(false);
      for (let j = i + 1; j < boxes.length; j++) expect(boxOverlap(boxes[i], boxes[j])).toBe(false);
      // A label may touch its own dot's edge but never another point's dot.
      for (const p of pts) {
        if (p.id === entries[i][0]) continue;
        expect(boxOverlap(boxes[i], { x: p.x - p.r, y: p.y - p.r, w: 2 * p.r, h: 2 * p.r })).toBe(false);
      }
    }
    expect(placed.get("BTC")).toBeDefined();
    for (const b of boxes) expect(b.x >= 0 && b.y >= 0 && b.x + b.w <= 400 && b.y + b.h <= 300).toBe(true);
  });

  it("never draws a label over another point's dot", () => {
    const pts = [
      { id: "A", x: 100, y: 100, r: 10, text: "AAA", priority: 2 },
      { id: "B", x: 135, y: 100, r: 10, text: "BBB", priority: 1 },
    ];
    const placed = placeLabels(pts, [], bounds);
    const a = placed.get("A")!.box;
    expect(boxOverlap(a, { x: 125, y: 90, w: 20, h: 20 })).toBe(false);
  });

  it("hides a label that cannot fit anywhere", () => {
    const placed = placeLabels([{ id: "X", x: 5, y: 5, r: 4, text: "LONGLABEL", priority: 1 }], [], { x: 0, y: 0, w: 12, h: 12 });
    expect(placed.size).toBe(0);
  });
});

describe("quadrantDomain", () => {
  it("includes zero and fits one-sided data", () => {
    const d = quadrantDomain([-12, -3, -1], 2);
    expect(d.min).toBeLessThan(-12);
    expect(d.max).toBeGreaterThan(0);
  });
  it("keeps at least the minimum share on each side of zero", () => {
    const d = quadrantDomain([-12, -3, -1], 2, 0.3);
    expect(d.max / (d.max - d.min)).toBeGreaterThanOrEqual(0.3 - 1e-9);
    const e = quadrantDomain([1, 5, 9], 2, 0.3);
    expect(-e.min / (e.max - e.min)).toBeGreaterThanOrEqual(0.3 - 1e-9);
  });
  it("widens a tiny range to the minimum span", () => {
    const d = quadrantDomain([0.1, -0.1], 4);
    expect(d.max - d.min).toBeGreaterThanOrEqual(4);
  });
});
