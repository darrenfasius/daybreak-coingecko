import { extent, pad, project, smoothPath } from "@/lib/charts/geometry";
import { tokens } from "@/lib/design/tokens";

/**
 * Tiny static trend line. Server-renderable (no hooks): drawn in a fixed viewBox
 * and stretched to its box, with a non-scaling stroke so it stays crisp.
 */
export function Sparkline({
  values,
  width = 96,
  height = 28,
  color,
  className = "",
}: {
  values: readonly number[];
  width?: number;
  height?: number;
  color?: string;
  className?: string;
}) {
  const clean = values.filter(Number.isFinite);
  if (clean.length < 2) return <div style={{ width, height }} className={className} />;
  const stroke = color ?? (clean[clean.length - 1] >= clean[0] ? tokens.up : tokens.down);
  const pts = project(
    clean.map((v, i) => [i, v] as [number, number]),
    100,
    30,
    pad(extent(clean), 0.1),
  );
  return (
    <svg viewBox="0 0 100 30" preserveAspectRatio="none" style={{ width, height }} className={className} aria-hidden>
      <path d={smoothPath(pts)} fill="none" stroke={stroke} strokeWidth={1.5} vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
    </svg>
  );
}
