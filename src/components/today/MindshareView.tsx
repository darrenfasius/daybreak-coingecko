"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import { useCallback, useMemo, useState } from "react";
import { tokens } from "@/lib/design/tokens";
import { attentionGaps, attentionShares, NARRATIVE_SETS, type FlowsResult, type NarrativeSet } from "@/lib/market/flows";
import { PERIOD_LABEL, PERIOD_SPAN, type Period } from "@/lib/market/series";
import { PeriodSwitch } from "../ui/PeriodSwitch";
import { SharePart } from "../ui/SharePart";
import { HeatmapView, type SizeBy } from "./HeatmapView";

const OPTIONAL = [
  { id: "bitcoin", label: "Bitcoin" },
  { id: "ethereum", label: "Ethereum" },
  { id: "layer-1", label: "Other L1s" },
] as const;

const SET_ORDER: NarrativeSet[] = ["main", "top20"];

export function MindshareView({ sets }: { sets: Record<NarrativeSet, FlowsResult | null> }) {
  const [chosen, setChosen] = useState<NarrativeSet>(sets.main ? "main" : "top20");
  const flows = (sets[chosen] ?? sets.main ?? sets.top20)!;
  const [period, setPeriod] = useState<Period>("1D");
  const [sizeBy, setSizeBy] = useState<SizeBy>("volume");
  const [on, setOn] = useState<Record<string, boolean>>({ bitcoin: false, ethereum: false, "layer-1": true });
  const reduce = useReducedMotion();

  const include = useCallback((id: string) => (id in on ? on[id] : true), [on]);
  const shares = useMemo(() => attentionShares(flows.buckets, include, period), [flows, include, period]);
  const gaps = useMemo(() => attentionGaps(flows.buckets, include, period), [flows, include, period]);
  const max = shares[0]?.share ?? 1;
  const riser = [...shares].filter((s) => s.deltaPts !== undefined).sort((a, b) => b.deltaPts! - a.deltaPts!)[0];
  const faller = [...shares].filter((s) => s.deltaPts !== undefined).sort((a, b) => a.deltaPts! - b.deltaPts!)[0];
  const off = OPTIONAL.filter((o) => !on[o.id]).map((o) => o.label);
  const hidden = off.length ? ` Not shown: ${off.join(", ")}.` : "";

  return (
    <div className="space-y-5">
      <div className="segmented" role="group" aria-label="Narrative list">
        {SET_ORDER.map((id) => (
          <button key={id} type="button" aria-pressed={chosen === id} disabled={!sets[id]} onClick={() => setChosen(id)}>
            {NARRATIVE_SETS[id].label}
          </button>
        ))}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Include sectors">
          <span className="mr-1 text-[11px] text-text-3">Include</span>
          {OPTIONAL.map((o) => (
            <button
              key={o.id}
              type="button"
              aria-pressed={on[o.id]}
              onClick={() => setOn((s) => ({ ...s, [o.id]: !s[o.id] }))}
              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors ${
                on[o.id] ? "border-accent/50 bg-accent-soft text-text" : "border-line text-text-3 hover:text-text-2"
              }`}
            >
              <span className={`size-1.5 rounded-full ${on[o.id] ? "bg-accent" : "bg-line-strong"}`} />
              {o.label}
            </button>
          ))}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="segmented" role="group" aria-label="Tile size">
            <button type="button" aria-pressed={sizeBy === "volume"} onClick={() => setSizeBy("volume")}>
              Attention
            </button>
            <button type="button" aria-pressed={sizeBy === "cap"} onClick={() => setSizeBy("cap")}>
              Market cap
            </button>
          </div>
          <PeriodSwitch value={period} onChange={setPeriod} />
        </div>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_18rem]">
        <SharePart
          label={`Narrative heatmap · ${NARRATIVE_SETS[chosen].label} · ${PERIOD_SPAN[period]}`}
          note={`Each tile is a coin, sized by ${sizeBy === "volume" ? "24h trading volume" : "market value"} and colored by price change ${PERIOD_LABEL[period]}.${hidden}`}
        >
          <HeatmapView flows={flows} period={period} sizeBy={sizeBy} include={include} />
        </SharePart>

        <SharePart
          label={`Share of trading attention · ${NARRATIVE_SETS[chosen].label}${gaps.length ? "" : ` · change ${PERIOD_LABEL[period]}`}`}
          note={`Each sector's share of 24h trading volume among the sectors shown. Stablecoins are left out.${hidden}`}
        >
          <p className="text-[11px] text-text-3">
            Share of trading attention{gaps.length ? "" : ` · change ${PERIOD_LABEL[period]}`}
          </p>
          {gaps.length > 0 && (
            <p className="mt-1.5 text-[11px] leading-relaxed text-text-3">
              Change {PERIOD_LABEL[period]} isn&apos;t shown: CoinGecko&apos;s volume history for {gaps.join(", ")} has a gap at that time, so the
              shares then can&apos;t be compared fairly.
            </p>
          )}
          {riser && faller && riser.id !== faller.id && (
            <p className="mt-1.5 text-sm leading-snug text-text-2">
              <span className="text-text">{riser.label}</span> is gaining attention, <span className="text-text">{faller.label}</span> is losing it.
            </p>
          )}
          <ul className="mt-4 space-y-3">
            <AnimatePresence initial={false}>
              {shares.map((s, i) => (
                <motion.li
                  key={s.id}
                  layout={!reduce}
                  initial={reduce ? false : { opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.35, ease: tokens.easeOut }}
                  className="text-sm"
                >
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="text-text-2">{s.label}</span>
                    <span className="flex items-baseline gap-2">
                      <span className="num text-text">{(s.share * 100).toFixed(1)}%</span>
                      {gaps.length === 0 && <PtsDelta pts={s.deltaPts} />}
                    </span>
                  </div>
                  <div className="mt-1 h-1 overflow-hidden rounded-full bg-surface-3">
                    <motion.div
                      className="h-full rounded-full bg-accent"
                      initial={false}
                      animate={{ width: `${(s.share / max) * 100}%` }}
                      transition={{ duration: reduce ? 0 : 0.6, delay: reduce ? 0 : i * 0.03, ease: tokens.easeOut }}
                    />
                  </div>
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </SharePart>
      </div>

      <p className="text-[11px] leading-relaxed text-text-3">
        Attention = 24h trading volume of each sector&apos;s top coins, as a share of the sectors shown. Each coin is counted once, in the first
        sector on the list that claims it.
        Stablecoins are always left out: they sit on one side of almost every trade. Tile color = price change {PERIOD_LABEL[period]}.
      </p>
    </div>
  );
}

function PtsDelta({ pts }: { pts: number | undefined }) {
  if (pts === undefined) return <span className="num w-14 text-right text-[11px] text-text-3">n/a</span>;
  const flat = Math.abs(pts) < 0.05;
  return (
    <span className={`num w-14 text-right text-[11px] ${flat ? "text-text-3" : pts > 0 ? "text-up" : "text-down"}`}>
      {flat ? "±0.0" : `${pts > 0 ? "+" : "-"}${Math.abs(pts).toFixed(1)}`} pts
    </span>
  );
}
