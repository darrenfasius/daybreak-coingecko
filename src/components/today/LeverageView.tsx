import { formatPct, formatSignedUsd, formatUsd } from "@/lib/format";
import type { Leverage, LeverageRow } from "@/lib/market/data/sections";
import { STATE_TAG, STATE_TONE, tallyStates, type LeverageState } from "@/lib/market/leverage";
import { Delta } from "../ui/Delta";

const TONE_CLASS = { up: "bg-up-soft text-up", down: "bg-down-soft text-down", neutral: "bg-surface-3 text-text-2" } as const;
const TONE_BAR = { up: "bg-up", down: "bg-down", neutral: "bg-text-3" } as const;

/** What each tag means, shown once under the rows so nobody has to guess. */
const LEGEND: { state: LeverageState; text: string }[] = [
  { state: "long_flush", text: "price down, bets down: traders who bet on a rise are closing out" },
  { state: "new_shorts", text: "price down, bets up: traders are betting it falls further" },
  { state: "new_longs", text: "price up, bets up: traders are betting it rises further" },
  { state: "short_squeeze", text: "price up, bets down: traders who bet on a fall are closing out" },
];

export function LeverageView({ data }: { data: Leverage }) {
  const rows = data.rows.slice(0, 8);
  const tally = tallyStates(rows.map((r) => r.reading.state));
  const top = tally[0];
  const maxPrice = Math.max(...rows.map((r) => Math.abs(r.priceChange24hPct)).filter(Number.isFinite), 1);
  const maxOi = Math.max(...rows.map((r) => Math.abs(r.oiChange24hPct)).filter(Number.isFinite), 1);

  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 gap-4">
        <div>
          <dt className="text-[11px] text-text-3">Open futures bets, top {data.coins} coins</dt>
          <dd className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="num text-xl tracking-tight">{formatUsd(data.total)}</span>
            <Delta pct={data.change24hPct} />
          </dd>
          <dd className="num text-[11px] text-text-3">{formatSignedUsd(data.change24hAbs)} in 24h</dd>
        </div>
        <div>
          <dt className="text-[11px] text-text-3">Which way traders lean</dt>
          <dd className="mt-0.5 text-sm leading-snug text-text">{data.fundingText}</dd>
          <dd className="num text-[11px] text-text-3" title="Average funding rate per 8 hours, weighted by open interest">
            funding {data.weightedFunding.toFixed(4)}% / 8h
          </dd>
        </div>
      </dl>

      {top && (
        <div>
          <p className="text-sm text-text-2">
            <span className="text-text">
              {top.count} of {rows.length} top coins
            </span>{" "}
            show the same thing: <span className={`whitespace-nowrap rounded px-1.5 py-0.5 text-xs ${TONE_CLASS[STATE_TONE[top.state]]}`}>{STATE_TAG[top.state]}</span>
          </p>
          <div className="mt-2 flex h-2 overflow-hidden rounded-full bg-surface-3" aria-hidden>
            {tally.map((t) => (
              <div key={t.state} className={`${TONE_BAR[STATE_TONE[t.state]]} border-r border-bg last:border-0`} style={{ width: `${(t.count / rows.length) * 100}%`, opacity: t.state === top.state ? 0.9 : 0.45 }} />
            ))}
          </div>
        </div>
      )}

      <div>
        <div className="grid grid-cols-[2.75rem_minmax(0,1fr)_minmax(0,1fr)_6.75rem] sm:grid-cols-[3rem_minmax(0,1fr)_minmax(0,1fr)_7.5rem] gap-x-2 pb-1.5 text-[11px] text-text-3">
          <span>Coin</span>
          <span>Price 24h</span>
          <span>Futures bets 24h</span>
          <span>What it means</span>
        </div>
        <ul className="divide-y divide-line">
          {rows.map((r) => (
            <Row key={r.id} r={r} maxPrice={maxPrice} maxOi={maxOi} />
          ))}
        </ul>
      </div>

      <ul className="space-y-1 text-[11px] leading-relaxed text-text-3">
        {LEGEND.map((l) => (
          <li key={l.state}>
            <span className={STATE_TONE[l.state] === "up" ? "text-up" : "text-down"}>{STATE_TAG[l.state]}</span>: {l.text}.
          </li>
        ))}
        <li>Futures bets = open interest. CoinGecko doesn&apos;t publish liquidations, so none are counted here.</li>
      </ul>
    </div>
  );
}

function Row({ r, maxPrice, maxOi }: { r: LeverageRow; maxPrice: number; maxOi: number }) {
  const tone = STATE_TONE[r.reading.state];
  return (
    <li className="grid grid-cols-[2.75rem_minmax(0,1fr)_minmax(0,1fr)_6.75rem] sm:grid-cols-[3rem_minmax(0,1fr)_minmax(0,1fr)_7.5rem] items-center gap-x-2 py-2 text-sm" title={r.reading.detail}>
      <span className="font-medium text-text">{r.symbol}</span>
      <MiniBar pct={r.priceChange24hPct} max={maxPrice} />
      <MiniBar pct={r.oiChange24hPct} max={maxOi} />
      {/* Fixed-width column, tags left-aligned: one clean edge under the header whatever the label length. */}
      <span className={`justify-self-start whitespace-nowrap rounded-md px-2 py-0.5 text-[11px] leading-5 ${TONE_CLASS[tone]}`}>{STATE_TAG[r.reading.state]}</span>
    </li>
  );
}

/** Small bar growing left (down) or right (up) from a centre line, with the value beside it. */
function MiniBar({ pct, max }: { pct: number; max: number }) {
  if (!Number.isFinite(pct)) return <span className="text-[11px] text-text-3">n/a</span>;
  const w = Math.min(50, (Math.abs(pct) / max) * 50);
  const up = pct >= 0;
  return (
    <span className="flex min-w-0 items-center gap-1.5">
      <span className="relative h-2 min-w-0 max-w-20 flex-1">
        <span className="absolute inset-y-[-2px] left-1/2 w-px bg-line-strong" />
        <span
          className={`absolute inset-y-0 rounded-sm ${up ? "bg-up" : "bg-down"}`}
          style={{ width: `${Math.max(w, 2)}%`, left: up ? "50%" : undefined, right: up ? undefined : "50%" }}
        />
      </span>
      <span className={`num w-11 shrink-0 text-right text-[11px] ${up ? "text-up" : "text-down"}`}>{formatPct(pct)}</span>
    </span>
  );
}
