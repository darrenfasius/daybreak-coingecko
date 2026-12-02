"use client";

import { motion, useReducedMotion } from "motion/react";
import { useMemo, useState } from "react";
import { heatColor, HEAT_SATURATION } from "@/lib/charts/color";
import { inset, squarify, type Rect } from "@/lib/charts/treemap";
import { tokens } from "@/lib/design/tokens";
import { formatPct, formatUsd } from "@/lib/format";
import type { BucketResult, FlowsResult, MemberResult } from "@/lib/market/flows";
import { PERIOD_LABEL, type Period } from "@/lib/market/series";
import { useWidth } from "../charts/useWidth";

const HEADER = 20;
const GAP = 2;

export type SizeBy = "volume" | "cap";

interface Tile extends Rect {
  sector: BucketResult;
  member: MemberResult;
}

/**
 * Narrative heatmap: sectors as blocks, coins as tiles. Tile size = attention
 * (24h trading volume) or market cap; color = % change over the chosen period.
 * Controlled by MindshareView, which owns the period, size mode and included sectors.
 */
export function HeatmapView({
  flows,
  period,
  sizeBy,
  include,
}: {
  flows: FlowsResult;
  period: Period;
  sizeBy: SizeBy;
  include: (id: string) => boolean;
}) {
  const [ref, width] = useWidth<HTMLDivElement>();
  const [hover, setHover] = useState<Tile | null>(null);
  const reduce = useReducedMotion();
  const height = width < 640 ? 520 : 460;
  const sat = HEAT_SATURATION[period];

  const sizeOf = (m: MemberResult) => (sizeBy === "volume" ? m.volume24h : m.marketCap);
  const sectors = useMemo(
    () => flows.buckets.filter((b) => !b.excludeFromVolumeShare && include(b.id) && b.members.some((m) => sizeOf(m) > 0)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sizeOf depends only on sizeBy
    [flows, sizeBy, include],
  );

  const layout = useMemo(() => {
    if (width <= 0) return { blocks: [], tiles: [] as Tile[] };
    const blocks = squarify(
      sectors.map((s) => ({ value: s.members.reduce((a, m) => a + sizeOf(m), 0), data: s })),
      { x: 0, y: 0, w: width, h: height },
    );
    const tiles: Tile[] = [];
    for (const b of blocks) {
      const inner = inset(b, GAP);
      const body = { x: inner.x, y: inner.y + HEADER, w: inner.w, h: Math.max(0, inner.h - HEADER) };
      for (const t of squarify(
        b.data.members.map((m) => ({ value: sizeOf(m), data: m })),
        body,
      ))
        tiles.push({ ...inset(t, GAP / 2), sector: b.data, member: t.data });
    }
    return { blocks, tiles };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- sizeOf depends only on sizeBy
  }, [sectors, width, height, sizeBy]);

  const total = sectors.reduce((a, s) => a + s.members.reduce((x, m) => x + sizeOf(m), 0), 0);

  return (
    <div className="space-y-4">
      <div ref={ref} className="relative w-full overflow-hidden rounded-xl bg-bg" style={{ height }} onPointerLeave={() => setHover(null)}>
        {width > 0 && (
          <svg width={width} height={height} role="img" aria-label={`Narrative heatmap, colored by change ${PERIOD_LABEL[period]}`}>
            {layout.blocks.map((b) => {
              const inner = inset(b, GAP);
              const sectorPct = b.data.change[period]?.pct;
              const share = total > 0 ? (b.value / total) * 100 : 0;
              return (
                <g key={b.data.id}>
                  <motion.rect
                    initial={false}
                    animate={{ x: inner.x, y: inner.y, width: inner.w, height: inner.h }}
                    transition={{ duration: reduce ? 0 : 0.6, ease: tokens.easeOut }}
                    rx={6}
                    fill={tokens.surface}
                  />
                  {inner.w > 60 && (
                    <motion.text
                      initial={false}
                      animate={{ x: inner.x + 6, y: inner.y + 14 }}
                      transition={{ duration: reduce ? 0 : 0.6, ease: tokens.easeOut }}
                      fontSize={11}
                      fill={tokens.text2}
                      className="select-none"
                    >
                      <tspan fontWeight={600} fill={tokens.text}>
                        {b.data.label}
                      </tspan>
                      {inner.w > 150 && <tspan dx={6}>{share.toFixed(1)}%</tspan>}
                      {inner.w > 110 && sectorPct !== undefined && (
                        <tspan dx={6} fill={sectorPct >= 0 ? tokens.up : tokens.down}>
                          {formatPct(sectorPct)}
                        </tspan>
                      )}
                    </motion.text>
                  )}
                </g>
              );
            })}
            {layout.tiles.map((t, i) => {
              const pct = t.member.change[period];
              const big = Math.min(t.w, t.h);
              // Fit the symbol to the tile: Geist semibold caps average ~0.64em per character.
              const symbolFit = (t.w - 8) / (Math.max(2, t.member.symbol.length) * 0.64);
              const font = Math.min(20, big / 3.2, symbolFit);
              const showSym = font >= 9 && t.h > 20;
              const showPct = showSym && t.w > 44 && t.h > 38;
              const hot = hover?.member.id === t.member.id;
              return (
                <g key={t.member.id} onPointerEnter={() => setHover(t)} style={{ cursor: "default" }}>
                  <motion.rect
                    initial={reduce ? false : { opacity: 0 }}
                    animate={{ x: t.x, y: t.y, width: Math.max(0, t.w), height: Math.max(0, t.h), opacity: 1, fill: heatColor(pct, sat) }}
                    transition={{ duration: reduce ? 0 : 0.6, ease: tokens.easeOut, opacity: { delay: reduce ? 0 : i * 0.008 } }}
                    rx={4}
                    stroke={hot ? tokens.text : "transparent"}
                    strokeWidth={1.5}
                  />
                  {showSym && (
                    <motion.text
                      initial={false}
                      animate={{ x: t.x + t.w / 2, y: t.y + t.h / 2 + (showPct ? -font * 0.15 : font * 0.35) }}
                      transition={{ duration: reduce ? 0 : 0.6, ease: tokens.easeOut }}
                      textAnchor="middle"
                      fontSize={font}
                      fontWeight={600}
                      fill={tokens.text}
                      className="pointer-events-none select-none"
                    >
                      {t.member.symbol}
                    </motion.text>
                  )}
                  {showPct && (
                    <motion.text
                      initial={false}
                      animate={{ x: t.x + t.w / 2, y: t.y + t.h / 2 + font * 0.95 }}
                      transition={{ duration: reduce ? 0 : 0.6, ease: tokens.easeOut }}
                      textAnchor="middle"
                      fontSize={Math.max(9, font * 0.62)}
                      fill={tokens.text}
                      fillOpacity={0.8}
                      className="num pointer-events-none select-none"
                    >
                      {pct === undefined ? "n/a" : formatPct(pct)}
                    </motion.text>
                  )}
                </g>
              );
            })}
          </svg>
        )}
        {hover && <HoverCard tile={hover} period={period} width={width} height={height} />}
      </div>

      <Legend saturation={sat} />
    </div>
  );
}

function HoverCard({ tile, period, width, height }: { tile: Tile; period: Period; width: number; height: number }) {
  const m = tile.member;
  const left = tile.x + tile.w + 8 + 200 > width ? Math.max(4, tile.x - 208) : tile.x + tile.w + 8;
  const top = Math.min(Math.max(4, tile.y), height - 120);
  return (
    <div className="pointer-events-none absolute z-10 w-[200px] rounded-lg border border-line-strong bg-surface-3/95 p-3 text-xs shadow-xl backdrop-blur" style={{ left, top }}>
      <p className="text-[10px] text-text-3">{tile.sector.label}</p>
      <p className="mt-0.5 font-medium text-text">
        {m.name} <span className="text-text-3">{m.symbol}</span>
      </p>
      <dl className="mt-2 space-y-1">
        <Row label={PERIOD_LABEL[period]} value={m.change[period] === undefined ? "n/a" : formatPct(m.change[period]!)} tone={m.change[period]} />
        <Row label="24h volume" value={formatUsd(m.volume24h)} />
        <Row label="Market cap" value={formatUsd(m.marketCap)} />
      </dl>
    </div>
  );
}

function Row({ label, value, tone }: { label: string; value: string; tone?: number }) {
  const color = tone === undefined ? "text-text" : tone >= 0 ? "text-up" : "text-down";
  return (
    <div className="flex justify-between gap-3">
      <dt className="text-text-3">{label}</dt>
      <dd className={`num ${color}`}>{value}</dd>
    </div>
  );
}

function Legend({ saturation }: { saturation: number }) {
  const stops = [-1, -0.5, -0.2, 0, 0.2, 0.5, 1].map((k) => k * saturation);
  return (
    <div className="flex items-center gap-2 text-[10px] text-text-3">
      <span className="num">{formatPct(-saturation, { digits: 0 })}</span>
      <div className="flex h-2 flex-1 max-w-56 overflow-hidden rounded-full">
        {stops.map((p) => (
          <div key={p} className="flex-1" style={{ background: heatColor(p, saturation) }} />
        ))}
      </div>
      <span className="num">{formatPct(saturation, { digits: 0 })}</span>
    </div>
  );
}
