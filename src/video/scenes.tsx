import { createContext, useContext, type ReactNode } from "react";
import { useCurrentFrame } from "remotion";
import { tokens } from "@/lib/design/tokens";
import { formatPct, formatPrice, formatSignedUsd, formatUsd } from "@/lib/format";
import { SunMark } from "./Chrome";
import { FONT, MONO, progress, riseStyle, useUnit, Words } from "./motion";
import { BarRows, CoinRows, NetRows, Pill, VideoArea, VideoGauge } from "./parts";
import { useLineCounter, type LineCounter } from "./text-fit";
import type { BriefingData } from "./schema";

export const SceneTopInset = createContext(0);

export interface Stat {
  value: string;
  pct?: number;
  sub?: string;
}

const TEXT_GAP = { landscape: 28, stacked: 22 };
const EYEBROW_SIZE = 26;
const TITLE_LEADING = 1.08;
const SUB_LEADING = 1.3;
const PILL_WIDTH = 230;

function statSizes(square: boolean) {
  return { value: square ? 72 : 96, sub: square ? 28 : 32 };
}

function statHeight(stat: Stat, width: number, u: number, square: boolean, countLines: LineCounter): number {
  const size = statSizes(square);
  const valueWidth = stat.value.length * size.value * 0.62 * u + (stat.pct !== undefined ? PILL_WIDTH * u : 0);
  const valueLines = valueWidth > width ? 2 : 1;
  const value = valueLines * size.value * 1.15 * u;
  if (!stat.sub) return value;
  const subLines = countLines(stat.sub, { fontFamily: FONT, fontSize: size.sub * u }, width);
  return value + 14 * u + subLines * size.sub * SUB_LEADING * u;
}

export function Layout({ eyebrow, title, stat, visual }: { eyebrow: string; title: string; stat?: Stat; visual: (w: number, h: number) => ReactNode }) {
  const frame = useCurrentFrame();
  const { u, width, height, landscape, portrait, square } = useUnit();
  const countLines = useLineCounter();
  const padX = 110 * u;
  const top = (120 + useContext(SceneTopInset)) * u;
  const bottom = 150 * u;
  const gap = (landscape ? 80 : 56) * u;
  const innerW = width - 2 * padX;
  const innerH = height - top - bottom;
  const long = title.length > 90 ? 0.62 : title.length > 60 ? 0.78 : 1;
  const titleSize = (landscape ? 64 : portrait ? 72 : 54) * u * long;
  const textGap = (landscape ? TEXT_GAP.landscape : TEXT_GAP.stacked) * u;

  const textW = landscape ? width * 0.4 : innerW;
  const titleLines = countLines(title, { fontFamily: FONT, fontSize: titleSize, fontWeight: 500, letterSpacing: "-0.03em" }, textW);
  const measuredTextH = EYEBROW_SIZE * 1.3 * u + textGap + titleLines * titleSize * TITLE_LEADING + (stat ? textGap + statHeight(stat, textW, u, square, countLines) : 0);
  const textH = landscape ? innerH : Math.min(measuredTextH, innerH * 0.55);
  const visW = landscape ? innerW - textW - gap : innerW;
  const visH = landscape ? innerH : innerH - textH - gap;

  return (
    <div style={{ position: "absolute", left: padX, top, width: innerW, height: innerH, display: "flex", flexDirection: landscape ? "row" : "column", justifyContent: landscape ? "flex-start" : "center", gap, fontFamily: FONT }}>
      <div style={{ width: textW, height: textH, flexShrink: 0, overflow: "hidden", display: "flex", flexDirection: "column", justifyContent: landscape ? "center" : "flex-start", gap: textGap }}>
        <div style={{ fontSize: EYEBROW_SIZE * u, lineHeight: 1.3, letterSpacing: "0.14em", textTransform: "uppercase", color: tokens.text3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis", ...riseStyle(frame, 4, u) }}>
          {eyebrow}
        </div>
        <div style={{ fontSize: titleSize, lineHeight: TITLE_LEADING, letterSpacing: "-0.03em", color: tokens.text, fontWeight: 500 }}>
          <Words text={title} start={8} />
        </div>
        {stat && <BigNumber {...stat} />}
      </div>
      <div
        style={{
          width: visW,
          height: landscape ? visH : undefined,
          maxHeight: visH,
          flexShrink: 0,
          overflow: "hidden",
          display: "flex",
          alignItems: landscape ? "center" : "flex-start",
          justifyContent: landscape ? "flex-start" : "center",
        }}
      >
        {visual(visW, visH)}
      </div>
    </div>
  );
}

export function BigNumber({ value, pct, sub, start = 24 }: Stat & { start?: number }) {
  const frame = useCurrentFrame();
  const { u, square } = useUnit();
  const size = statSizes(square);
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 * u }}>
      <div style={{ display: "flex", alignItems: "center", gap: 24 * u, flexWrap: "wrap" }}>
        <span style={{ fontFamily: MONO, fontSize: size.value * u, lineHeight: 1.15, letterSpacing: "-0.03em", color: tokens.text, ...riseStyle(frame, start, u) }}>{value}</span>
        {pct !== undefined && <Pill pct={pct} start={start + 8} />}
      </div>
      {sub && <div style={{ fontSize: size.sub * u, lineHeight: SUB_LEADING, color: tokens.text2, ...riseStyle(frame, start + 14, u) }}>{sub}</div>}
    </div>
  );
}

export function IntroScene({ data }: { data: BriefingData }) {
  const frame = useCurrentFrame();
  const { u } = useUnit();
  const rise = progress(frame, 0, 40);
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 36 * u, fontFamily: FONT, textAlign: "center", padding: `0 ${120 * u}px` }}>
      <SunMark size={220 * u} rise={rise} rays={progress(frame, 28, 18)} />
      <div style={{ fontSize: 88 * u, fontWeight: 600, letterSpacing: "-0.04em", color: tokens.text, ...riseStyle(frame, 18, u) }}>Daybreak</div>
      <div style={{ fontSize: 30 * u, letterSpacing: "0.12em", textTransform: "uppercase", color: tokens.text3, ...riseStyle(frame, 26, u) }}>
        Market briefing · {data.date}
      </div>
    </div>
  );
}

export function OutroScene({ data }: { data: BriefingData }) {
  const frame = useCurrentFrame();
  const { u } = useUnit();
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 30 * u, fontFamily: FONT, textAlign: "center", padding: `0 ${120 * u}px` }}>
      <SunMark size={140 * u} rise={1} rays={1 - progress(frame, 40, 20)} />
      <div style={{ fontSize: 60 * u, fontWeight: 500, letterSpacing: "-0.03em", color: tokens.text, maxWidth: 1400 * u }}>
        <Words text={data.headline} start={6} />
      </div>
      <div style={{ fontSize: 30 * u, color: tokens.text2, ...riseStyle(frame, 26, u) }}>Your daily market brief · daybreak</div>
      <div style={{ fontSize: 26 * u, color: tokens.text3, ...riseStyle(frame, 32, u) }}>Data powered by CoinGecko API</div>
    </div>
  );
}

export function MarketScene({ d }: { d: NonNullable<BriefingData["market"]> }) {
  return (
    <Layout
      eyebrow="Total crypto market"
      title={Math.abs(d.changePct) < 0.25 ? "Crypto is flat today" : `Crypto is ${d.changePct > 0 ? "up" : "down"} ${formatPct(Math.abs(d.changePct), { signed: false })} today`}
      stat={{ value: formatUsd(d.totalMarketCap), pct: d.changePct, sub: `${formatSignedUsd(d.changeAbs)} in 24h · BTC dominance ${d.btcDominance.toFixed(1)}%` }}
      visual={(w, h) => <VideoArea series={d.chart} width={w} height={h * 0.8} start={20} />}
    />
  );
}

const UNUSUAL_KIND: Record<NonNullable<BriefingData["unusual"]>["items"][number]["kind"], string> = {
  narrative: "Narrative",
  stablecoins: "Stablecoins",
  attention: "Attention",
  sentiment: "Sentiment",
};

const UNUSUAL_SIZE = {
  list: { badge: 56, gap: 24, kind: 22, headline: 38, detail: 28, between: 40 },
  single: { badge: 84, gap: 32, kind: 26, headline: 0, detail: 42, between: 0 },
};
const UNUSUAL_GROWTH = 1.25;

export function UnusualScene({ d }: { d: NonNullable<BriefingData["unusual"]> }) {
  const frame = useCurrentFrame();
  const { u } = useUnit();
  const countLines = useLineCounter();
  const single = d.items.length === 1;
  return (
    <Layout
      eyebrow="What's unusual today"
      title={single ? d.items[0].headline : `${d.items.length} moves stand out today`}
      visual={(w, h) => {
        const z = single ? UNUSUAL_SIZE.single : UNUSUAL_SIZE.list;
        const heightAt = (k: number) => {
          const textW = w - (z.badge + z.gap) * k;
          return (
            d.items.reduce((a, item) => {
              const head = single ? 0 : countLines(item.headline, { fontFamily: FONT, fontSize: z.headline * k, fontWeight: 500 }, textW) * z.headline * 1.2 + 10;
              const detail = countLines(item.detail, { fontFamily: FONT, fontSize: z.detail * k }, textW) * z.detail * 1.35;
              return a + Math.max(z.badge, z.kind * 1.3 + 10 + head + detail) * k;
            }, 0) +
            (d.items.length - 1) * z.between * k
          );
        };
        let k = u * Math.min(UNUSUAL_GROWTH, h / heightAt(u));
        for (let i = 0; i < 6 && heightAt(k) > h; i++) k *= (h / heightAt(k)) * 0.97;
        return (
          <div style={{ width: w, display: "flex", flexDirection: "column", gap: z.between * k, fontFamily: FONT }}>
            {d.items.map((item, i) => {
              const up = item.tone === "up";
              return (
                <div key={item.id} style={{ display: "flex", gap: z.gap * k, alignItems: "flex-start", ...riseStyle(frame, 26 + i * 10, u) }}>
                  <span
                    style={{
                      width: z.badge * k,
                      height: z.badge * k,
                      flexShrink: 0,
                      borderRadius: "50%",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: z.badge * 0.42 * k,
                      background: up ? tokens.upSoft : tokens.downSoft,
                      color: up ? tokens.up : tokens.down,
                    }}
                  >
                    {up ? "\u25B2" : "\u25BC"}
                  </span>
                  <div style={{ minWidth: 0, display: "flex", flexDirection: "column", gap: 10 * k }}>
                    <div style={{ fontSize: z.kind * k, lineHeight: 1.3, letterSpacing: "0.14em", textTransform: "uppercase", color: tokens.text3 }}>{UNUSUAL_KIND[item.kind]}</div>
                    {!single && <div style={{ fontSize: z.headline * k, lineHeight: 1.2, fontWeight: 500, color: tokens.text }}>{item.headline}</div>}
                    <div style={{ fontSize: z.detail * k, lineHeight: 1.35, color: tokens.text2 }}>{item.detail}</div>
                  </div>
                </div>
              );
            })}
          </div>
        );
      }}
    />
  );
}

export function BitcoinScene({ d }: { d: NonNullable<BriefingData["bitcoin"]> }) {
  return (
    <Layout
      eyebrow="Bitcoin"
      title={`Bitcoin ${d.changePct >= 0 ? "rose" : "fell"} ${formatPct(Math.abs(d.changePct), { signed: false })} in 24 hours`}
      stat={{ value: formatPrice(d.price), pct: d.changePct, sub: `24h range ${formatPrice(d.rangeLow)} to ${formatPrice(d.rangeHigh)}` }}
      visual={(w, h) => <VideoArea series={d.chart} width={w} height={h * 0.8} start={20} color="#f7931a" />}
    />
  );
}

export function SentimentScene({ d }: { d: NonNullable<BriefingData["sentiment"]> }) {
  const frame = useCurrentFrame();
  const { u } = useUnit();
  const since =
    d.weekAgo === null
      ? null
      : Math.round(d.weekAgo) === Math.round(d.value)
        ? `Same as a week ago (${Math.round(d.weekAgo)})`
        : `A week ago: ${Math.round(d.weekAgo)}, ${d.weekAgoLabel === d.label ? "also " : ""}${d.weekAgoLabel?.toLowerCase()}`;
  return (
    <Layout
      eyebrow="Sentiment · Fear & Greed"
      title={`The market feels ${d.label.toLowerCase()}`}
      stat={{ value: `${Math.round(d.value)} / 100`, sub: since ?? undefined }}
      visual={(w, h) => (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 24 * u }}>
          <VideoGauge value={d.value} size={Math.min(w, (h - 96 * u) / 0.6)} start={18} />
          <div style={{ fontSize: 40 * u, lineHeight: 1.15, color: tokens.text2, ...riseStyle(frame, 50, u) }}>{d.label}</div>
        </div>
      )}
    />
  );
}

export function LeverageScene({ d }: { d: NonNullable<BriefingData["leverage"]> }) {
  const frame = useCurrentFrame();
  const { u } = useUnit();
  return (
    <Layout
      eyebrow="Leverage · futures bets"
      title={d.headline}
      stat={{ value: formatUsd(d.openInterest), pct: d.oiChangePct, sub: "Open futures bets on the top 25 coins" }}
      visual={() => (
        <div style={{ fontSize: 44 * u, lineHeight: 1.35, color: tokens.text2, maxWidth: 820 * u, ...riseStyle(frame, 34, u) }}>{d.detail}</div>
      )}
    />
  );
}

export function FlowsScene({ d }: { d: NonNullable<BriefingData["flows"]> }) {
  const best = d.rows[0];
  const worst = d.rows[d.rows.length - 1];
  const sc = d.stablecoinChange;
  return (
    <Layout
      eyebrow="Money flows · 24h"
      title={`${best.label} held up best, ${worst.label} fell most`}
      stat={
        sc !== null && Math.abs(sc) >= 1e8
          ? { value: formatSignedUsd(sc), sub: sc > 0 ? "Stablecoins minted: fresh cash coming in" : "Stablecoins redeemed: cash leaving crypto" }
          : undefined
      }
      visual={(w, h) => <BarRows rows={d.rows} start={22} mode="diverging" format={(v) => formatPct(v)} width={w} height={h} />}
    />
  );
}

export function MindshareScene({ d }: { d: NonNullable<BriefingData["mindshare"]> }) {
  const riser = [...d.rows].filter((r) => r.delta !== undefined && r.delta > 0).sort((a, b) => b.delta! - a.delta!)[0];
  return (
    <Layout
      eyebrow="Narrative mindshare · 24h"
      title={riser ? `${riser.label} is gaining the market's attention` : `${d.rows[0].label} leads the market's attention`}
      visual={(w, h) => <BarRows rows={d.rows} start={22} mode="share" format={(v) => `${v.toFixed(1)}%`} width={w} height={h} highlight={riser?.id} />}
    />
  );
}

export function MoversScene({ d }: { d: NonNullable<BriefingData["movers"]> }) {
  const frame = useCurrentFrame();
  const { u, portrait } = useUnit();
  const col = (title: string, rows: typeof d.gainers, start: number, up: boolean, s: number) => (
    <div style={{ flex: 1, minWidth: 0, display: "flex", flexDirection: "column", gap: 18 * u * s }}>
      <div style={{ fontSize: 24 * u, color: tokens.text3, letterSpacing: "0.1em", textTransform: "uppercase", ...riseStyle(frame, start, u) }}>{title}</div>
      {rows.map((r, i) => (
        <div key={r.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 16 * u, ...riseStyle(frame, start + 6 + i * 5, u) }}>
          <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
            <span style={{ fontSize: 44 * u * s, lineHeight: 1.1, color: tokens.text, fontWeight: 500, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.label}</span>
            <span style={{ fontSize: 22 * u * s, color: tokens.text3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.sub}</span>
          </span>
          <span style={{ fontFamily: MONO, fontSize: 40 * u * s, color: up ? tokens.up : tokens.down }}>{formatPct(r.value)}</span>
        </div>
      ))}
    </div>
  );
  return (
    <Layout
      eyebrow="Top movers · 24h"
      title={`${d.gainers[0].label} led the day, ${d.losers[0].label} fell hardest`}
      visual={(w, h) => {
        const need = portrait ? 2 * 300 * u + 60 * u : 300 * u;
        const s = Math.min(1, h / need);
        return (
          <div style={{ width: w, display: "flex", flexDirection: portrait ? "column" : "row", gap: (portrait ? 60 : 70) * u * s }}>
            {col("Biggest gains", d.gainers, 20, true, s)}
            {col("Biggest drops", d.losers, 36, false, s)}
          </div>
        );
      }}
    />
  );
}

export function TradfiScene({ d }: { d: NonNullable<BriefingData["tradfi"]> }) {
  const btc = d.rows.find((r) => r.id === "bitcoin");
  const spx = d.rows.find((r) => r.id === "spdr-s-p-500-etf-trust");
  const title =
    btc && spx ? `Bitcoin ${btc.value >= spx.value ? "beat" : "lagged"} the S&P 500 today` : `${d.rows[0].label} led crypto and markets today`;
  return (
    <Layout
      eyebrow="Crypto vs stocks & commodities · 24h"
      title={title}
      visual={(w, h) => <BarRows rows={d.rows.map((r) => ({ id: r.id, label: r.label, value: r.value }))} start={22} mode="diverging" format={(v) => formatPct(v)} width={w} height={h} />}
    />
  );
}

const tone = (v: number | null): "up" | "down" | "neutral" => (v === null || Math.abs(v) < 0.05 ? "neutral" : v > 0 ? "up" : "down");

export function TrendingScene({ d }: { d: NonNullable<BriefingData["trending"]> }) {
  const top = d.rows[0];
  return (
    <Layout
      eyebrow="Trending on CoinGecko"
      title={`${top.sub ?? top.label} is the most searched coin today`}
      visual={(w, h) => (
        <CoinRows
          rows={d.rows.map((r) => ({ id: r.id, label: r.label, sub: r.sub, image: r.image, value: formatPct(r.value), tone: tone(r.value) }))}
          start={20}
          width={w}
          height={h}
        />
      )}
    />
  );
}

const age = (h: number) => (h < 1 ? "Listed under an hour ago" : h < 48 ? `Listed ${Math.round(h)}h ago` : `Listed ${Math.round(h / 24)} days ago`);

export function NewCoinsScene({ d }: { d: NonNullable<BriefingData["newcoins"]> }) {
  return (
    <Layout
      eyebrow="New on CoinGecko"
      title={`${d.rows.length} new coins already trading with real volume`}
      visual={(w, h) => (
        <CoinRows
          rows={d.rows.map((r) => ({
            id: r.id,
            label: r.label,
            sub: r.name,
            image: r.image,
            value: r.change24h === null ? formatPrice(r.price) : formatPct(r.change24h),
            tone: tone(r.change24h),
            note: r.change24h === null ? age(r.ageHours) : `${formatPrice(r.price)} · ${age(r.ageHours).toLowerCase()}`,
          }))}
          start={20}
          width={w}
          height={h}
        />
      )}
    />
  );
}

const COIN_NAME: Record<string, string> = { bitcoin: "Bitcoin", ethereum: "Ether", solana: "Solana" };

export function TreasuriesScene({ d }: { d: NonNullable<BriefingData["treasuries"]> }) {
  const frame = useCurrentFrame();
  const { u } = useUnit();
  const lead = d.rows[0];
  const name = COIN_NAME[lead.id] ?? lead.label;
  const title =
    lead.added > lead.reduced
      ? `More companies added ${name} than sold it this month`
      : lead.reduced > lead.added
        ? `More companies sold ${name} than added it this month`
        : `Company ${name} holdings barely moved this month`;
  return (
    <Layout
      eyebrow="Company treasuries · 30 days"
      title={title}
      stat={{ value: formatUsd(lead.valueUsd), sub: `${lead.label} held by public companies · ${lead.shareOfSupply.toFixed(1)}% of all ${lead.label}` }}
      visual={(w, h) => {
        const s = Math.min(1, h / (d.rows.length * 180 * u));
        return (
          <div style={{ width: w, display: "flex", flexDirection: "column", gap: 40 * u * s, fontFamily: FONT }}>
            {d.rows.map((r, i) => {
              const total = Math.max(r.added + r.reduced + r.unchanged, 1);
              const p = progress(frame, 26 + i * 8, 30);
              const seg = (n: number, color: string) => <span style={{ width: `${(n / total) * 100 * p}%`, background: color, height: "100%" }} />;
              return (
                <div key={r.id} style={{ display: "flex", flexDirection: "column", gap: 12 * u * s, ...riseStyle(frame, 20 + i * 8, u) }}>
                  <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", fontSize: 34 * u * s }}>
                    <span style={{ color: tokens.text, fontWeight: 500 }}>{r.label}</span>
                    <span style={{ fontFamily: MONO, color: tokens.text2, fontSize: 28 * u * s }}>{formatUsd(r.valueUsd)}</span>
                  </div>
                  <div style={{ display: "flex", height: 22 * u * s, borderRadius: 8 * u, overflow: "hidden", background: tokens.surface3, gap: 3 * u }}>
                    {seg(r.added, tokens.up)}
                    {seg(r.reduced, tokens.down)}
                    {seg(r.unchanged, tokens.text3)}
                  </div>
                  <div style={{ fontSize: 24 * u * s, color: tokens.text3 }}>
                    <span style={{ color: tokens.up }}>{r.added} added</span> · <span style={{ color: tokens.down }}>{r.reduced} reduced</span> · {r.unchanged} held
                  </div>
                </div>
              );
            })}
          </div>
        );
      }}
    />
  );
}

export function InsightsScene({ d: full }: { d: NonNullable<BriefingData["insights"]> }) {
  const frame = useCurrentFrame();
  const { u, landscape } = useUnit();
  const d = landscape ? full : { ...full, news: full.news.slice(0, 2) };
  const lead = d.items[0];
  return (
    <Layout
      eyebrow={lead ? "CoinGecko AI insight" : "In the news"}
      title={lead ? lead.title : "What the headlines say today"}
      visual={(w, h) => {
        const linesOf = (text: string, size: number, max: number) => Math.min(max, Math.max(1, Math.ceil((text.length * size * 0.5 * u) / w)));
        const lines = d.news.length ? 4 : 8;
        const descLines = lead ? linesOf(lead.description, 34, lines) : 0;
        const need = (lead ? descLines * 34 * 1.4 + 34 : 0) + (d.news.length ? 42 + d.news.reduce((a, n) => a + linesOf(n.title, 30, 2) * 30 * 1.3 + 30 + 20, 0) : 0);
        const s = Math.min(1, h / (need * u));
        return (
          <div style={{ width: w, maxHeight: h, display: "flex", flexDirection: "column", gap: 34 * u * s, fontFamily: FONT }}>
            {lead && (
              <div style={{ fontSize: 34 * u * s, lineHeight: 1.4, color: tokens.text2, display: "-webkit-box", WebkitLineClamp: lines, WebkitBoxOrient: "vertical", overflow: "hidden", ...riseStyle(frame, 26, u) }}>
                {lead.description}
              </div>
            )}
            {d.news.length > 0 && (
              <div style={{ display: "flex", flexDirection: "column", gap: 20 * u * s }}>
                <div style={{ fontSize: 22 * u * s, letterSpacing: "0.12em", textTransform: "uppercase", color: tokens.text3, ...riseStyle(frame, 36, u) }}>Headlines</div>
                {d.news.map((n, i) => (
                  <div key={n.title} style={{ borderLeft: `${3 * u}px solid ${tokens.accent}`, paddingLeft: 20 * u, ...riseStyle(frame, 42 + i * 6, u) }}>
                    <div style={{ fontSize: 30 * u * s, lineHeight: 1.3, color: tokens.text, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{n.title}</div>
                    {n.source && <div style={{ fontSize: 22 * u * s, color: tokens.text3, marginTop: 4 * u }}>{n.source}</div>}
                  </div>
                ))}
              </div>
            )}
          </div>
        );
      }}
    />
  );
}

export function WhaleWatchScene({ d }: { d: NonNullable<BriefingData["whales"]> }) {
  const b = d.biggest;
  return (
    <Layout
      eyebrow="Whale watch · Solana DEXs · 24h"
      title={d.lead}
      stat={b ? { value: formatUsd(b.usd), sub: `Biggest single trade: a ${b.label} ${b.kind}` } : undefined}
      visual={(w, h) => (
        <NetRows
          rows={d.rows.map((r) => ({ id: r.id, label: r.label, image: r.image, net: r.net, sub: `${r.buys} buy${r.buys === 1 ? "" : "s"} · ${r.sells} sell${r.sells === 1 ? "" : "s"}` }))}
          start={22}
          width={w}
          height={h}
          format={(v) => `${v >= 0 ? "+" : "\u2212"}${formatUsd(Math.abs(v))}`}
        />
      )}
    />
  );
}
