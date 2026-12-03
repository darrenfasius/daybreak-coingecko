import type { ReactNode } from "react";
import { AbsoluteFill, Sequence, useCurrentFrame } from "remotion";
import { tokens } from "@/lib/design/tokens";
import { formatPct, formatPrice, formatUsd } from "@/lib/format";
import { concentrationRead } from "@/lib/market/coin";
import { Background, Footer, SunMark } from "./Chrome";
import { coinVideoTimeline, type CoinTopic, type CoinVideoData, type CoinVideoProps } from "./coin-schema";
import { FONT, MONO, progress, riseStyle, SceneFrame, useUnit } from "./motion";
import { BarRows, VideoArea, VideoCoinLogo } from "./parts";
import { BigNumber, Layout, SceneTopInset } from "./scenes";
import { CROSSFADE } from "./schema";

type D = CoinVideoData;
const dir = (v: number) => (v >= 0 ? "rose" : "fell");

/** Small coin chip in the corner of every scene, so any clip of the video says which coin it is. */
function CoinTag({ d }: { d: D }) {
  const { u } = useUnit();
  return (
    <div style={{ position: "absolute", top: 48 * u, left: 72 * u, display: "flex", alignItems: "center", gap: 14 * u, fontFamily: FONT }}>
      <VideoCoinLogo src={d.image} symbol={d.symbol} size={44 * u} />
      <span style={{ fontSize: 28 * u, fontWeight: 600, color: tokens.text }}>{d.name}</span>
      <span style={{ fontFamily: MONO, fontSize: 24 * u, color: tokens.text3 }}>{d.symbol}</span>
    </div>
  );
}

function CoinIntro({ d }: { d: D }) {
  const frame = useCurrentFrame();
  const { u } = useUnit();
  const p = progress(frame, 0, 30);
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 30 * u, fontFamily: FONT, textAlign: "center", padding: `0 ${120 * u}px` }}>
      <div style={{ transform: `scale(${0.7 + 0.3 * p})`, opacity: p, filter: `blur(${(1 - p) * 12}px)` }}>
        <VideoCoinLogo src={d.image} symbol={d.symbol} size={200 * u} />
      </div>
      <div style={{ fontSize: 96 * u, fontWeight: 600, letterSpacing: "-0.04em", color: tokens.text, ...riseStyle(frame, 14, u) }}>{d.name}</div>
      <div style={{ fontFamily: MONO, fontSize: 32 * u, color: tokens.text2, ...riseStyle(frame, 20, u) }}>
        {d.symbol}
        {d.rank ? ` · Rank #${d.rank}` : ""}
      </div>
      <div style={{ fontSize: 28 * u, letterSpacing: "0.12em", textTransform: "uppercase", color: tokens.text3, ...riseStyle(frame, 28, u) }}>Coin briefing · {d.date}</div>
    </div>
  );
}

function CoinOutro({ d }: { d: D }) {
  const frame = useCurrentFrame();
  const { u } = useUnit();
  const lines = d.takeaways.slice(0, 3);
  return (
    <div style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", justifyContent: "center", gap: 30 * u, fontFamily: FONT, padding: `0 ${140 * u}px` }}>
      <div style={{ display: "flex", alignItems: "center", gap: 18 * u, ...riseStyle(frame, 0, u) }}>
        <VideoCoinLogo src={d.image} symbol={d.symbol} size={64 * u} />
        <span style={{ fontSize: 30 * u, letterSpacing: "0.12em", textTransform: "uppercase", color: tokens.text3 }}>{d.symbol} in plain words</span>
      </div>
      {lines.map((t, i) => (
        <div key={t} style={{ display: "flex", gap: 22 * u, fontSize: 44 * u, lineHeight: 1.3, color: tokens.text, ...riseStyle(frame, 8 + i * 8, u) }}>
          <span style={{ width: 12 * u, height: 12 * u, borderRadius: "50%", background: tokens.accent, marginTop: 22 * u, flexShrink: 0 }} />
          <span>{t}</span>
        </div>
      ))}
      <div style={{ display: "flex", alignItems: "center", gap: 14 * u, marginTop: 20 * u, fontSize: 26 * u, color: tokens.text3, ...riseStyle(frame, 36, u) }}>
        <SunMark size={36 * u} /> Daybreak · Data powered by CoinGecko API
      </div>
    </div>
  );
}

function PriceScene({ d, p }: { d: D; p: NonNullable<D["price"]> }) {
  const wk = p.change7dPct;
  const day = p.change24hPct;
  const title = wk !== null ? `${d.symbol} ${dir(wk)} ${formatPct(Math.abs(wk), { signed: false })} this week` : day !== null ? `${d.symbol} ${dir(day)} ${formatPct(Math.abs(day), { signed: false })} today` : `${d.symbol} this week`;
  const sub = [day !== null ? `Today ${formatPct(day)}` : null, p.athChangePct !== null && p.athChangePct < -1 ? `${formatPct(Math.abs(p.athChangePct), { signed: false, digits: 0 })} below its all-time high` : null, p.marketCap ? `market cap ${formatUsd(p.marketCap)}` : null]
    .filter(Boolean)
    .join(" · ");
  const up = p.chart[p.chart.length - 1][1] >= p.chart[0][1];
  return (
    <Layout
      eyebrow={`${d.symbol} price · 7 days`}
      title={title}
      stat={<BigNumber value={formatPrice(p.price)} pct={wk ?? undefined} sub={sub || undefined} />}
      visual={(w, h) => <VideoArea uid="coin-price" series={p.chart} width={w} height={h * 0.8} start={20} color={up ? tokens.up : tokens.down} />}
    />
  );
}

function HoldersScene({ d, h }: { d: D; h: NonNullable<D["holders"]> }) {
  const wk = h.change7dPct;
  const title = wk === null || Math.abs(wk) < 0.05 ? `Wallets holding ${d.symbol} held steady this week` : `Wallets holding ${d.symbol} ${wk > 0 ? "grew" : "fell"} ${formatPct(Math.abs(wk), { signed: false, digits: 2 })} this week`;
  const up = h.chart[h.chart.length - 1][1] >= h.chart[0][1];
  return (
    <Layout
      eyebrow="Holders · 30 days"
      title={title}
      stat={<BigNumber value={h.now.toLocaleString("en-US")} sub={h.change30dPct !== null ? `wallets · ${formatPct(h.change30dPct, { digits: 1 })} over 30 days` : "wallets hold it today"} />}
      visual={(w, hh) => <VideoArea uid="coin-holders" series={h.chart} width={w} height={hh * 0.8} start={20} color={up ? tokens.up : tokens.down} />}
    />
  );
}

function OwnersScene({ d, o }: { d: D; o: NonNullable<D["owners"]> }) {
  const pct = Math.round(o.top10Share * 100);
  return (
    <Layout
      eyebrow="Who owns it"
      title={`The 10 largest wallets hold ${pct}% of ${d.symbol}`}
      stat={<BigNumber value={`${pct}%`} sub={`Ownership is ${concentrationRead(o.top10Share)}`} />}
      visual={(w, h) => (
        <BarRows rows={o.top.map((t, i) => ({ id: `${i}`, label: t.label, value: t.pct }))} start={22} mode="share" format={(v) => `${v.toFixed(1)}%`} width={w} height={h} highlight="0" />
      )}
    />
  );
}

function WhalesScene({ d, w }: { d: D; w: NonNullable<D["whales"]> }) {
  const frame = useCurrentFrame();
  const { u } = useUnit();
  const title =
    w.lean === "buying" ? `Big traders bought more ${d.symbol} than they sold` : w.lean === "selling" ? `Big traders sold more ${d.symbol} than they bought` : `Big ${d.symbol} buys and sells were about even`;
  const window = w.hours >= 24 ? "last 24 hours" : `last ${w.hours} hours`;
  const total = w.buys.usd + w.sells.usd;
  const buyShare = total > 0 ? w.buys.usd / total : 0.5;
  const grow = progress(frame, 24, 30);
  return (
    <Layout
      eyebrow={`Whale moves · ${window}`}
      title={title}
      stat={<BigNumber value={`${w.net >= 0 ? "+" : "−"}${formatUsd(Math.abs(w.net))}`} sub={`net, from trades over ${formatUsd(w.threshold)}`} />}
      visual={(width, h) => {
        const s = Math.min(1, h / ((140 + w.biggest.length * 70) * u));
        return (
          <div style={{ width, display: "flex", flexDirection: "column", gap: 34 * u * s, fontFamily: FONT }}>
            <div style={riseStyle(frame, 20, u)}>
              <div style={{ display: "flex", height: 34 * u * s, borderRadius: 10 * u, overflow: "hidden", background: tokens.surface3 }}>
                <div style={{ width: `${buyShare * 100 * grow}%`, background: tokens.up }} />
                <div style={{ flex: 1 }} />
                <div style={{ width: `${(1 - buyShare) * 100 * grow}%`, background: tokens.down }} />
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", marginTop: 14 * u * s, fontSize: 30 * u * s }}>
                <span style={{ color: tokens.up }}>
                  Bought <span style={{ fontFamily: MONO }}>{formatUsd(w.buys.usd)}</span> <span style={{ color: tokens.text3 }}>· {w.buys.count} trades</span>
                </span>
                <span style={{ color: tokens.down }}>
                  Sold <span style={{ fontFamily: MONO }}>{formatUsd(w.sells.usd)}</span> <span style={{ color: tokens.text3 }}>· {w.sells.count} trades</span>
                </span>
              </div>
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 16 * u * s }}>
              <div style={{ fontSize: 22 * u * s, letterSpacing: "0.12em", textTransform: "uppercase", color: tokens.text3, ...riseStyle(frame, 30, u) }}>Largest trades</div>
              {w.biggest.map((b, i) => (
                <div key={i} style={{ display: "flex", alignItems: "center", gap: 20 * u * s, ...riseStyle(frame, 36 + i * 6, u) }}>
                  <span
                    style={{
                      width: 96 * u * s,
                      textAlign: "center",
                      fontSize: 22 * u * s,
                      fontWeight: 600,
                      letterSpacing: "0.08em",
                      textTransform: "uppercase",
                      padding: `${6 * u * s}px 0`,
                      borderRadius: 8 * u,
                      background: b.kind === "buy" ? tokens.upSoft : tokens.downSoft,
                      color: b.kind === "buy" ? tokens.up : tokens.down,
                    }}
                  >
                    {b.kind}
                  </span>
                  <span style={{ fontFamily: MONO, fontSize: 36 * u * s, color: tokens.text }}>{formatUsd(b.usd)}</span>
                </div>
              ))}
            </div>
          </div>
        );
      }}
    />
  );
}

function TradersScene({ d, t }: { d: D; t: NonNullable<D["traders"]> }) {
  const title =
    t.habit === "selling" ? `${d.symbol}'s most profitable traders are taking profit` : t.habit === "adding" ? `${d.symbol}'s most profitable traders are still buying` : `${d.symbol}'s top traders are buying and selling evenly`;
  return (
    <Layout
      eyebrow="Smart money · all time"
      title={title}
      stat={<BigNumber value={formatUsd(t.totalProfit)} sub={`profit made by its ${t.count} most profitable wallets`} />}
      visual={(w, h) => <BarRows rows={t.top.map((r, i) => ({ id: `${i}`, label: r.who, value: r.profit }))} start={22} mode="share" format={(v) => `+${formatUsd(v)}`} width={w} height={h} />}
    />
  );
}

function VsBtcScene({ d, v }: { d: D; v: NonNullable<D["vsbtc"]> }) {
  const frame = useCurrentFrame();
  const { u } = useUnit();
  // Headline without the trailing numbers: the bars show them.
  const title = v.headline.replace(/ \([^)]*\)\.$/, "");
  const max = Math.max(...v.rows.flatMap((r) => [Math.abs(r.coin), Math.abs(r.btc)]), 0.1);
  return (
    <Layout
      eyebrow={`${d.symbol} compared with Bitcoin`}
      title={title}
      visual={(w, h) => {
        // Grows into tall frames (9:16) instead of leaving the space empty.
        const s = Math.min(1.5, h / (v.rows.length * 170 * u), w / (620 * u));
        const labelW = 200 * u * s;
        const valW = 230 * u * s;
        const barW = w - labelW - valW;
        const bar = (val: number, color: string, start: number) => {
          const len = (Math.abs(val) / max) * (barW / 2) * progress(frame, start, 26);
          return (
            <span style={{ position: "relative", width: barW, height: 26 * u * s }}>
              <span style={{ position: "absolute", left: barW / 2, top: -6 * u, bottom: -6 * u, width: 2 * u, background: tokens.lineStrong }} />
              <span style={{ position: "absolute", top: 0, bottom: 0, borderRadius: 6 * u, background: color, width: Math.max(len, 3 * u), left: val >= 0 ? barW / 2 : barW / 2 - Math.max(len, 3 * u) }} />
            </span>
          );
        };
        return (
          <div style={{ width: w, display: "flex", flexDirection: "column", gap: 44 * u * s, fontFamily: FONT }}>
            {v.rows.map((r, i) => (
              <div key={r.period} style={{ display: "flex", alignItems: "center", ...riseStyle(frame, 20 + i * 8, u) }}>
                <span style={{ width: labelW, fontSize: 30 * u * s, color: tokens.text2 }}>{r.period}</span>
                <span style={{ display: "flex", flexDirection: "column", gap: 14 * u * s }}>
                  {bar(r.coin, tokens.accent, 24 + i * 8)}
                  {bar(r.btc, "#f7931a", 28 + i * 8)}
                </span>
                <span style={{ width: valW, display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 6 * u * s, fontFamily: MONO, fontSize: 28 * u * s }}>
                  <span style={{ color: tokens.text }}>
                    {d.symbol} {formatPct(r.coin)}
                  </span>
                  <span style={{ color: tokens.text3 }}>BTC {formatPct(r.btc)}</span>
                </span>
              </div>
            ))}
          </div>
        );
      }}
    />
  );
}

function FuturesScene({ d, f }: { d: D; f: NonNullable<D["futures"]> }) {
  const frame = useCurrentFrame();
  const { u } = useUnit();
  const ch = f.change24hPct;
  const abs = ch === null ? null : f.openInterest - f.openInterest / (1 + ch / 100);
  const title =
    ch === null || Math.abs(ch) < 1 || abs === null
      ? `Betting on ${d.symbol}'s price is steady`
      : ch > 0
        ? `Traders put ${formatUsd(Math.abs(abs))} more into bets on ${d.symbol}`
        : `Traders pulled ${formatUsd(Math.abs(abs))} out of bets on ${d.symbol}`;
  return (
    <Layout
      eyebrow="Futures · trader bets"
      title={title}
      stat={<BigNumber value={formatUsd(f.openInterest)} pct={ch ?? undefined} sub={`riding on ${d.symbol}'s price right now`} />}
      visual={() => (
        <div style={{ display: "flex", flexDirection: "column", gap: 28 * u, maxWidth: 860 * u, fontFamily: FONT }}>
          <div style={{ fontSize: 40 * u, lineHeight: 1.35, color: tokens.text2, ...riseStyle(frame, 30, u) }}>
            This is money traders have bet on where {d.symbol} goes next, often with borrowed funds.
          </div>
          {f.lean && <div style={{ fontSize: 44 * u, lineHeight: 1.3, color: tokens.text, ...riseStyle(frame, 40, u) }}>{f.lean}.</div>}
        </div>
      )}
    />
  );
}

function InsightScene({ i }: { i: NonNullable<D["insight"]> }) {
  const frame = useCurrentFrame();
  const { u } = useUnit();
  return (
    <Layout
      eyebrow="CoinGecko AI insight"
      title={i.title}
      visual={(w, h) => (
        // As many whole lines as fit (at most 9), so the text never gets cut mid-line.
        <div style={{ width: w, fontSize: 36 * u, lineHeight: 1.45, color: tokens.text2, fontFamily: FONT, display: "-webkit-box", WebkitLineClamp: Math.max(2, Math.min(9, Math.floor(h / (36 * 1.45 * u)))), WebkitBoxOrient: "vertical", overflow: "hidden", ...riseStyle(frame, 26, u) }}>
          {i.description}
        </div>
      )}
    />
  );
}

function NewsScene({ d, n }: { d: D; n: NonNullable<D["news"]> }) {
  const frame = useCurrentFrame();
  const { u } = useUnit();
  return (
    <Layout
      eyebrow="Latest news"
      title={`${d.symbol} in the headlines`}
      visual={(w, h) => {
        // Each headline: up to 2 lines at 36u × 1.3 + source line (~36u) + gap (34u) ≈ 165u.
        const s = Math.min(1, h / (n.items.length * 170 * u));
        return (
          <div style={{ width: w, display: "flex", flexDirection: "column", gap: 34 * u * s, fontFamily: FONT }}>
            {n.items.map((x, i) => (
              <div key={x.title} style={{ borderLeft: `${3 * u}px solid ${tokens.accent}`, paddingLeft: 24 * u, ...riseStyle(frame, 22 + i * 8, u) }}>
                <div style={{ fontSize: 36 * u * s, lineHeight: 1.3, color: tokens.text, display: "-webkit-box", WebkitLineClamp: 2, WebkitBoxOrient: "vertical", overflow: "hidden" }}>{x.title}</div>
                {x.source && <div style={{ fontSize: 24 * u * s, color: tokens.text3, marginTop: 6 * u }}>{x.source}</div>}
              </div>
            ))}
          </div>
        );
      }}
    />
  );
}

function topicScene(t: CoinTopic, d: D): ReactNode {
  switch (t) {
    case "price":
      return d.price && <PriceScene d={d} p={d.price} />;
    case "holders":
      return d.holders && <HoldersScene d={d} h={d.holders} />;
    case "owners":
      return d.owners && <OwnersScene d={d} o={d.owners} />;
    case "whales":
      return d.whales && <WhalesScene d={d} w={d.whales} />;
    case "traders":
      return d.traders && <TradersScene d={d} t={d.traders} />;
    case "vsbtc":
      return d.vsbtc && <VsBtcScene d={d} v={d.vsbtc} />;
    case "futures":
      return d.futures && <FuturesScene d={d} f={d.futures} />;
    case "insight":
      return d.insight && <InsightScene i={d.insight} />;
    case "news":
      return d.news && <NewsScene d={d} n={d.news} />;
  }
}

/** One coin, start to finish: intro → chosen scenes → takeaways. Length matches coinVideoDuration(). */
export function CoinBriefing({ data, topics }: CoinVideoProps) {
  const node = (key: "intro" | CoinTopic | "outro") =>
    key === "intro" ? (
      <CoinIntro d={data} />
    ) : key === "outro" ? (
      <CoinOutro d={data} />
    ) : (
      <SceneTopInset.Provider value={50}>
        <CoinTag d={data} />
        {topicScene(key, data)}
      </SceneTopInset.Provider>
    );
  return (
    <AbsoluteFill>
      <Background />
      {coinVideoTimeline(data, topics).map((s) => (
        <Sequence key={s.key} from={s.from} durationInFrames={s.duration} layout="none">
          <SceneFrame duration={s.duration} fade={CROSSFADE}>
            {node(s.key)}
          </SceneFrame>
        </Sequence>
      ))}
      <Footer date={data.date} />
    </AbsoluteFill>
  );
}

