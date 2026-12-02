import type { Rect } from "./treemap";

/**
 * Greedy label placement for scatter plots. For each point (largest first, so the
 * most important labels get the best spots) try right, left, above, below; take the
 * first spot that stays inside the bounds and doesn't overlap a placed label, another
 * point, or an obstacle (e.g. quadrant captions). If nothing fits, the label is hidden
 * rather than drawn on top of something; the point is still visible and hoverable.
 */

export interface LabelPoint {
  id: string;
  x: number;
  y: number;
  r: number;
  text: string;
  priority: number;
}

export interface PlacedLabel {
  id: string;
  x: number;
  y: number; // text baseline
  anchor: "start" | "middle" | "end";
  box: Rect;
}

const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h;
const inside = (a: Rect, b: Rect) => a.x >= b.x && a.y >= b.y && a.x + a.w <= b.x + b.w && a.y + a.h <= b.y + b.h;

export function placeLabels(points: LabelPoint[], obstacles: Rect[], bounds: Rect, fontSize = 10, charWidth = 0.62): Map<string, PlacedLabel> {
  const h = fontSize + 2;
  const pointBoxes: Rect[] = points.map((p) => ({ x: p.x - p.r, y: p.y - p.r, w: 2 * p.r, h: 2 * p.r }));
  const taken: Rect[] = [];
  const out = new Map<string, PlacedLabel>();
  const order = [...points].sort((a, b) => b.priority - a.priority);

  for (const p of order) {
    const w = p.text.length * fontSize * charWidth + 2;
    const gap = 4;
    const candidates: { box: Rect; x: number; y: number; anchor: PlacedLabel["anchor"] }[] = [
      { box: { x: p.x + p.r + gap, y: p.y - h / 2, w, h }, x: p.x + p.r + gap, y: p.y + fontSize / 2 - 1, anchor: "start" },
      { box: { x: p.x - p.r - gap - w, y: p.y - h / 2, w, h }, x: p.x - p.r - gap, y: p.y + fontSize / 2 - 1, anchor: "end" },
      { box: { x: p.x - w / 2, y: p.y - p.r - gap - h, w, h }, x: p.x, y: p.y - p.r - gap - 2, anchor: "middle" },
      { box: { x: p.x - w / 2, y: p.y + p.r + gap, w, h }, x: p.x, y: p.y + p.r + gap + fontSize, anchor: "middle" },
    ];
    const ownIndex = points.indexOf(p);
    const blockers = [...taken, ...obstacles, ...pointBoxes.filter((_, i) => i !== ownIndex)];
    const spot = candidates.find((c) => inside(c.box, bounds) && !blockers.some((b) => overlaps(c.box, b)));
    if (spot) {
      taken.push(spot.box);
      out.set(p.id, { id: p.id, x: spot.x, y: spot.y, anchor: spot.anchor, box: spot.box });
    }
  }
  return out;
}

/**
 * Axis domain that always includes 0, fits the data with padding, and keeps at least
 * `minSide` of the span on each side of 0 so every quadrant stays visible.
 */
export function quadrantDomain(values: number[], minAbs: number, minSide = 0.3, pad = 0.15): { min: number; max: number } {
  const finite = values.filter(Number.isFinite);
  let lo = Math.min(0, ...finite);
  let hi = Math.max(0, ...finite);
  if (hi - lo < minAbs) {
    hi = Math.max(hi, minAbs / 2);
    lo = Math.min(lo, -minAbs / 2);
  }
  const span = hi - lo;
  lo -= span * pad;
  hi += span * pad;
  const total = hi - lo;
  if (hi < total * minSide) hi = (minSide * -lo) / (1 - minSide);
  if (-lo < (hi - lo) * minSide) lo = -(minSide * hi) / (1 - minSide);
  return { min: lo, max: hi };
}
