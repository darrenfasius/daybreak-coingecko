export type XY = [number, number];

export interface Extent {
  min: number;
  max: number;
}

export function extent(values: readonly number[]): Extent {
  let min = Infinity;
  let max = -Infinity;
  for (const v of values) {
    if (!Number.isFinite(v)) continue;
    if (v < min) min = v;
    if (v > max) max = v;
  }
  if (min === Infinity) return { min: 0, max: 1 };
  if (min === max) {
    const pad = Math.abs(min) * 0.01 || 1;
    return { min: min - pad, max: max + pad };
  }
  return { min, max };
}

export function pad(e: Extent, ratio = 0.08): Extent {
  const r = e.max - e.min;
  return { min: e.min - r * ratio, max: e.max + r * ratio };
}

export function linearScale(domain: Extent, range: [number, number]) {
  const [r0, r1] = range;
  const d = domain.max - domain.min || 1;
  const f = (v: number) => r0 + ((v - domain.min) / d) * (r1 - r0);
  f.invert = (px: number) => domain.min + ((px - r0) / (r1 - r0 || 1)) * d;
  return f;
}

export function project(points: readonly XY[], width: number, height: number, yDomain?: Extent, inset = { top: 0, bottom: 0 }): XY[] {
  if (points.length === 0) return [];
  const x = linearScale({ min: points[0][0], max: points[points.length - 1][0] }, [0, width]);
  const y = linearScale(yDomain ?? pad(extent(points.map((p) => p[1]))), [height - inset.bottom, inset.top]);
  return points.map(([t, v]) => [x(t), y(v)]);
}

const r = (n: number) => Math.round(n * 100) / 100;

export function linePath(pts: readonly XY[]): string {
  return pts.map(([x, y], i) => `${i ? "L" : "M"}${r(x)},${r(y)}`).join("");
}

export function smoothPath(pts: readonly XY[]): string {
  const n = pts.length;
  if (n < 3) return linePath(pts);
  const dx: number[] = [];
  const m: number[] = [];
  for (let i = 0; i < n - 1; i++) {
    dx[i] = pts[i + 1][0] - pts[i][0];
    m[i] = dx[i] === 0 ? 0 : (pts[i + 1][1] - pts[i][1]) / dx[i];
  }
  const t: number[] = [m[0]];
  for (let i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
  t[n - 1] = m[n - 2];
  for (let i = 0; i < n - 1; i++) {
    if (m[i] === 0) {
      t[i] = 0;
      t[i + 1] = 0;
      continue;
    }
    const a = t[i] / m[i];
    const b = t[i + 1] / m[i];
    const h = a * a + b * b;
    if (h > 9) {
      const s = 3 / Math.sqrt(h);
      t[i] = s * a * m[i];
      t[i + 1] = s * b * m[i];
    }
  }
  let d = `M${r(pts[0][0])},${r(pts[0][1])}`;
  for (let i = 0; i < n - 1; i++) {
    const h = dx[i] / 3;
    d += `C${r(pts[i][0] + h)},${r(pts[i][1] + h * t[i])},${r(pts[i + 1][0] - h)},${r(pts[i + 1][1] - h * t[i + 1])},${r(pts[i + 1][0])},${r(pts[i + 1][1])}`;
  }
  return d;
}

export function areaPath(line: string, pts: readonly XY[], baseline: number): string {
  if (pts.length === 0) return "";
  return `${line}L${r(pts[pts.length - 1][0])},${r(baseline)}L${r(pts[0][0])},${r(baseline)}Z`;
}

export function nearestIndex(pts: readonly XY[], x: number): number {
  let lo = 0;
  let hi = pts.length - 1;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (pts[mid][0] < x) lo = mid + 1;
    else hi = mid;
  }
  if (lo > 0 && Math.abs(pts[lo - 1][0] - x) <= Math.abs(pts[lo][0] - x)) return lo - 1;
  return lo;
}

export function niceTicks(e: Extent, count = 4): number[] {
  const span = e.max - e.min;
  if (!(span > 0)) return [e.min];
  const raw = span / count;
  const pow = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((k) => k * pow).find((s) => s >= raw)!;
  const start = Math.ceil(e.min / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= e.max + step * 1e-9; v += step) ticks.push(Math.round(v / step) * step);
  return ticks;
}

export function gaugePoint(value: number, cx: number, cy: number, radius: number): XY {
  const a = Math.PI * (1 - Math.min(100, Math.max(0, value)) / 100);
  return [cx + radius * Math.cos(a), cy - radius * Math.sin(a)];
}

export function gaugeArc(from: number, to: number, cx: number, cy: number, radius: number): string {
  const [x0, y0] = gaugePoint(from, cx, cy, radius);
  const [x1, y1] = gaugePoint(to, cx, cy, radius);
  const large = Math.abs(to - from) > 50 ? 1 : 0;
  return `M${r(x0)},${r(y0)}A${radius},${radius} 0 ${large} 1 ${r(x1)},${r(y1)}`;
}

export function spreadLabels(ys: readonly number[], gap: number, min: number, max: number): number[] {
  const order = ys.map((y, i) => ({ y, i })).sort((a, b) => a.y - b.y);
  const pos = order.map((o) => Math.min(Math.max(o.y, min), max));
  for (let k = 1; k < pos.length; k++) if (pos[k] - pos[k - 1] < gap) pos[k] = pos[k - 1] + gap;
  const overflow = pos.length ? pos[pos.length - 1] - max : 0;
  if (overflow > 0) {
    pos[pos.length - 1] -= overflow;
    for (let k = pos.length - 2; k >= 0; k--) if (pos[k + 1] - pos[k] < gap) pos[k] = pos[k + 1] - gap;
  }
  const out = new Array<number>(ys.length);
  order.forEach((o, k) => (out[o.i] = pos[k]));
  return out;
}
