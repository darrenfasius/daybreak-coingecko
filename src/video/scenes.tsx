import type { ReactNode } from "react";
import { useCurrentFrame } from "remotion";
import { tokens } from "@/lib/design/tokens";
import { formatPct, formatPrice, formatSignedUsd, formatUsd } from "@/lib/format";
import { SunMark } from "./Chrome";
import { FONT, MONO, progress, riseStyle, useUnit, Words } from "./motion";
import { BarRows, Pill, VideoArea, VideoGauge } from "./parts";
import type { BriefingData } from "./schema";

/**
 * Scene layout: text block + visual. Landscape puts them side by side; portrait and
 * square stack them. Everything is in layout units (u) so one design serves all formats.
 */
function Layout({ eyebrow, title, stat, visual }: { eyebrow: string; title: string; stat?: ReactNode; visual: (w: number, h: number) => ReactNode }) {
  const frame = useCurrentFrame();
  const { u, width, height, landscape } = useUnit();
  const padX = 110 * u;
  const top = 120 * u;
  const bottom = 150 * u;
  const textW = landscape ? width * 0.4 : width - 2 * padX;
  const visW = landscape ? width - 2 * padX - textW - 80 * u : width - 2 * padX;
  const visH = landscape ? height - top - bottom : (height - top - bottom) * (height > width ? 0.52 : 0.46);
  return (
    <div style={{ position: "absolute", inset: 0, padding: `${top}px ${padX}px ${bottom}px`, display: "flex", flexDirection: landscape ? "row" : "column", gap: 80 * u, fontFamily: FONT }}>
      <div style={{ width: textW, display: "flex", flexDirection: "column", justifyContent: landscape ? "center" : "flex-start", gap: 28 * u }}>
        <div style={{ fontSize: 26 * u, letterSpacing: "0.14em", textTransform: "uppercase", color: tokens.text3, ...riseStyle(frame, 4, u) }}>{eyebrow}</div>
        <div style={{ fontSize: (landscape ? 64 : 70) * u, lineHeight: 1.08, letterSpacing: "-0.03em", color: tokens.text, fontWeight: 500 }}>
          <Words text={title} start={8} />
        </div>
        {stat}
      </div>
      <div style={{ width: visW, height: visH, display: "flex", alignItems: "center", justifyContent: "center", alignSelf: landscape ? "center" : "stretch" }}>{visual(visW, visH)}</div>
    </div>
  );
}

function BigNumber({ value, pct, sub, start = 24 }: { value: string; pct?: number; sub?: string; start?: number }) {
  const frame = useCurrentFrame();
  const { u } = useUnit();
  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 14 * u }}>
      <div style={{ display: "flex", alignItems: "center", gap: 24 * u, flexWrap: "wrap" }}>
        <span style={{ fontFamily: MONO, fontSize: 96 * u, letterSpacing: "-0.03em", color: tokens.text, ...riseStyle(frame, start, u) }}>{value}</span>
        {pct !== undefined && <Pill pct={pct} start={start + 8} />}
      </div>
      {sub && <div style={{ fontSize: 32 * u, color: tokens.text2, ...riseStyle(frame, start + 14, u) }}>{sub}</div>}
    </div>
  );
}

// ---------------------------------------------------------------- intro & outro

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

// ---------------------------------------------------------------- topic scenes

export function MarketScene({ d }: { d: NonNullable<BriefingData["market"]> }) {
  return (
    <Layout
      eyebrow="Total crypto market"
      title={Math.abs(d.changePct) < 0.25 ? "Crypto is flat today" : `Crypto is ${d.changePct > 0 ? "up" : "down"} ${formatPct(Math.abs(d.changePct), { signed: false })} today`}
      stat={<BigNumber value={formatUsd(d.totalMarketCap)} pct={d.changePct} sub={`${formatSignedUsd(d.changeAbs)} in 24h · BTC dominance ${d.btcDominance.toFixed(1)}%`} />}
      visual={(w, h) => <VideoArea uid="market" series={d.chart} width={w} height={h * 0.8} start={20} />}
    />
  );
}

export function BitcoinScene({ d }: { d: NonNullable<BriefingData["bitcoin"]> }) {
  return (
    <Layout
      eyebrow="Bitcoin"
      title={`Bitcoin ${d.changePct >= 0 ? "rose" : "fell"} ${formatPct(Math.abs(d.changePct), { signed: false })} in 24 hours`}
      stat={<BigNumber value={formatPrice(d.price)} pct={d.changePct} sub={`24h range ${formatPrice(d.rangeLow)} – ${formatPrice(d.rangeHigh)}`} />}
      visual={(w, h) => <VideoArea uid="btc" series={d.chart} width={w} height={h * 0.8} start={20} color="#f7931a" />}
    />
  );
}

export function SentimentScene({ d }: { d: NonNullable<BriefingData["sentiment"]> }) {
  const frame = useCurrentFrame();
  const { u } = useUnit();
  const since =
    d.weekAgo === null ? null : d.weekAgoLabel === d.label ? `Same as a week ago (${Math.round(d.weekAgo)})` : `A week ago: ${Math.round(d.weekAgo)}, ${d.weekAgoLabel?.toLowerCase()}`;
  return (
    <Layout
      eyebrow="Sentiment · Fear & Greed"
      title={`The market feels ${d.label.toLowerCase()}`}
      stat={<BigNumber value={`${Math.round(d.value)} / 100`} sub={since ?? undefined} />}
      visual={(w, h) => (
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 10 * u }}>
          <VideoGauge value={d.value} size={Math.min(w, h * 1.6)} start={18} />
          <div style={{ fontSize: 40 * u, color: tokens.text2, ...riseStyle(frame, 50, u) }}>{d.label}</div>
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
      stat={<BigNumber value={formatUsd(d.openInterest)} pct={d.oiChangePct} sub="Open futures bets on the top 25 coins" />}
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
        sc !== null && Math.abs(sc) >= 1e8 ? (
          <BigNumber value={formatSignedUsd(sc)} sub={sc > 0 ? "Stablecoins minted: fresh cash coming in" : "Stablecoins redeemed: cash leaving crypto"} />
        ) : undefined
      }
      visual={(w) => <BarRows rows={d.rows} start={22} mode="diverging" format={(v) => formatPct(v)} width={w} />}
    />
  );
}

export function MindshareScene({ d }: { d: NonNullable<BriefingData["mindshare"]> }) {
  const riser = [...d.rows].filter((r) => r.delta !== undefined && r.delta > 0).sort((a, b) => b.delta! - a.delta!)[0];
  return (
    <Layout
      eyebrow="Narrative mindshare · 24h"
      title={riser ? `${riser.label} is gaining the market's attention` : `${d.rows[0].label} leads the market's attention`}
      visual={(w) => <BarRows rows={d.rows} start={22} mode="share" format={(v) => `${v.toFixed(1)}%`} width={w} highlight={riser?.id} />}
    />
  );
}

export function MoversScene({ d }: { d: NonNullable<BriefingData["movers"]> }) {
  const frame = useCurrentFrame();
  const { u, landscape } = useUnit();
  const col = (title: string, rows: typeof d.gainers, start: number, up: boolean) => (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 20 * u }}>
      <div style={{ fontSize: 26 * u, color: tokens.text3, letterSpacing: "0.1em", textTransform: "uppercase", ...riseStyle(frame, start, u) }}>{title}</div>
      {rows.map((r, i) => (
        <div key={r.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", gap: 20 * u, ...riseStyle(frame, start + 6 + i * 5, u) }}>
          <span style={{ display: "flex", flexDirection: "column", minWidth: 0 }}>
            <span style={{ fontSize: 44 * u, color: tokens.text, fontWeight: 500 }}>{r.label}</span>
            <span style={{ fontSize: 24 * u, color: tokens.text3, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{r.sub}</span>
          </span>
          <span style={{ fontFamily: MONO, fontSize: 44 * u, color: up ? tokens.up : tokens.down }}>{formatPct(r.value)}</span>
        </div>
      ))}
    </div>
  );
  return (
    <Layout
      eyebrow="Top movers · 24h"
      title={`${d.gainers[0].label} led the day, ${d.losers[0].label} fell hardest`}
      visual={(w) => (
        <div style={{ width: w, display: "flex", flexDirection: landscape ? "row" : "column", gap: 70 * u }}>
          {col("Biggest gains", d.gainers, 20, true)}
          {col("Biggest drops", d.losers, 36, false)}
        </div>
      )}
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
      visual={(w) => <BarRows rows={d.rows.map((r) => ({ id: r.id, label: r.label, value: r.value }))} start={22} mode="diverging" format={(v) => formatPct(v)} width={w} />}
    />
  );
}
