/**
 * Squarified treemap (Bruls, Huizing & van Wijk, 2000). Lays out items as rectangles whose
 * areas are proportional to their values, keeping tiles as close to square as possible so
 * small tiles stay readable. Pure and deterministic; used by the narrative heatmap.
 */

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface TreemapItem<T> {
  value: number;
  data: T;
}

export interface TreemapTile<T> extends Rect {
  data: T;
  value: number;
}

/** Worst (largest) aspect ratio in a row laid along a side of length `side`. */
function worst(row: number[], side: number): number {
  const s = row.reduce((a, b) => a + b, 0);
  if (s <= 0 || side <= 0) return Infinity;
  const max = Math.max(...row);
  const min = Math.min(...row);
  return Math.max((side * side * max) / (s * s), (s * s) / (side * side * min));
}

export function squarify<T>(items: TreemapItem<T>[], bounds: Rect): TreemapTile<T>[] {
  const valid = items.filter((i) => Number.isFinite(i.value) && i.value > 0).sort((a, b) => b.value - a.value);
  const total = valid.reduce((a, i) => a + i.value, 0);
  if (total <= 0 || bounds.w <= 0 || bounds.h <= 0) return [];
  // Scale values to areas.
  const scale = (bounds.w * bounds.h) / total;
  const areas = valid.map((i) => i.value * scale);

  const out: TreemapTile<T>[] = [];
  let rect = { ...bounds };
  let start = 0;
  while (start < areas.length) {
    const side = Math.min(rect.w, rect.h);
    const row: number[] = [areas[start]];
    let end = start + 1;
    while (end < areas.length && worst([...row, areas[end]], side) <= worst(row, side)) {
      row.push(areas[end]);
      end++;
    }
    // Lay the row along the shorter side.
    const rowArea = row.reduce((a, b) => a + b, 0);
    const horizontal = rect.w >= rect.h; // row is a column on the left when the box is wide
    const thickness = rowArea / side;
    let offset = 0;
    row.forEach((area, k) => {
      const length = area / thickness;
      const item = valid[start + k];
      out.push(
        horizontal
          ? { x: rect.x, y: rect.y + offset, w: thickness, h: length, data: item.data, value: item.value }
          : { x: rect.x + offset, y: rect.y, w: length, h: thickness, data: item.data, value: item.value },
      );
      offset += length;
    });
    rect = horizontal
      ? { x: rect.x + thickness, y: rect.y, w: rect.w - thickness, h: rect.h }
      : { x: rect.x, y: rect.y + thickness, w: rect.w, h: rect.h - thickness };
    start = end;
  }
  return out;
}

/** Shrinks a rect by `p` on every side (never below zero). */
export function inset(r: Rect, p: number): Rect {
  return { x: r.x + p, y: r.y + p, w: Math.max(0, r.w - 2 * p), h: Math.max(0, r.h - 2 * p) };
}
