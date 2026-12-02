import { SourceLink } from "@/components/Attribution";
import { ChangePill, EventCard, ScoreBadge, TokenAvatar } from "@/components/EventCard";
import { Mascot } from "@/components/Mascot";
import { listEvents, type SignalEvent } from "@/lib/events";
import { formatHours, formatPct, formatPrice, formatUsd } from "@/lib/format";
import type { NarrativeEventData } from "@/lib/ingest/narratives";
import type { NewPoolEventData } from "@/lib/ingest/newPools";
import { getMarket, getRunStats } from "@/lib/market";

export const dynamic = "force-dynamic";

/**
 * "Right now" = the events from the latest ingest run of each kind. An asset that was
 * re-scored below the threshold in that run drops off instead of lingering.
 */
function latestRun(events: SignalEvent[]) {
  const latest = new Map<string, number>();
  for (const e of events) latest.set(e.kind, Math.max(latest.get(e.kind) ?? 0, e.detectedAt));
  return events.filter((e) => e.detectedAt === latest.get(e.kind)).sort((a, b) => b.score - a.score);
}

const fmtTime = (ms: number) => new Date(ms).toISOString().slice(11, 16) + " UTC";
const fmtDate = (ms: number) =>
  new Date(ms).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

export default async function FeedPage() {
  const [all, market, runs] = await Promise.all([listEvents({ withinHours: 24, limit: 500 }), getMarket(), getRunStats()]);
  const events = latestRun(all);
  const movers = events.filter((e) => e.kind === "mover");
  const narratives = events.filter((e) => e.kind === "narrative");
  const pools = events.filter((e) => e.kind === "new_pool");

  if (events.length === 0) {
    return (
      <div className="panel mx-auto flex max-w-md flex-col items-center gap-3 p-8 text-center">
        <Mascot size={110} mood="sleepy" />
        <h1 className="font-display text-2xl font-semibold">No signals yet</h1>
        <p className="font-bold text-ink-2">
          Run <code className="font-num">pnpm ingest</code> to pull the latest Solana data from CoinGecko.
        </p>
      </div>
    );
  }

  // Launch scores are cohort ranks (the top launch is always ~100), so they don't compete
  // with sector and mover scores for the headline.
  const lead = [...narratives, ...movers].sort((a, b) => b.score - a.score)[0] ?? events[0];
  const updated = runs.finishedAt ?? lead.detectedAt;
  const moverJob = runs.jobs.movers as { candidates?: number } | undefined;
  const poolJob = runs.jobs.new_pools as { cohort?: number } | undefined;

  return (
    <div className="space-y-12">
      {/* Masthead */}
      <section className="grid gap-6 lg:grid-cols-[1.4fr_1fr] lg:items-end">
        <div>
          <p className="eyebrow">Solana market wire · {fmtDate(updated)}</p>
          <h1 className="mt-2 text-[1.75rem] font-black leading-tight tracking-tight sm:text-4xl">
            {lead.title}: <span className="text-ink-2">{lead.reasons[0]?.text}</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm font-bold text-ink-3">
            Signal ranks every story by how unusual it is for that asset, against its own history, not by raw size.
            Scores run 0–100; every card says why it fired.
          </p>
        </div>
        <dl className="panel grid grid-cols-2">
          {market && (
            <Stat label="SOL">
              <span className="font-num">{formatPrice(market.sol.priceUsd)}</span>{" "}
              {market.sol.change24h !== null && <ChangePill pct={market.sol.change24h} suffix="24h" />}
            </Stat>
          )}
          <Stat label="Unusual movers">
            <span className="font-num">{movers.length}</span>
            {moverJob?.candidates ? <span className="block text-xs text-ink-3 sm:inline sm:text-sm"> of {moverJob.candidates} scanned</span> : null}
          </Stat>
          <Stat label="Standout launches">
            <span className="font-num">{pools.length}</span>
            {poolJob?.cohort ? <span className="block text-xs text-ink-3 sm:inline sm:text-sm"> of {poolJob.cohort} new pools</span> : null}
          </Stat>
          <Stat label="Updated">
            <span className="font-num">{fmtTime(updated)}</span>
          </Stat>
        </dl>
      </section>

      {movers.length > 0 && (
        <Section title="Movers" hint="Tokens trading far outside their own 7-day norm" count={movers.length}>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {movers.map((e) => (
              <EventCard key={e.id} e={e} />
            ))}
          </div>
        </Section>
      )}

      {narratives.length > 0 && (
        <Section title="Sector rotation" hint="Solana sectors measured against SOL, today and over 7 days" count={narratives.length}>
          <RotationTable events={narratives} />
        </Section>
      )}

      {pools.length > 0 && (
        <Section title="New pools" hint="Launches that beat the rest of the last 48h cohort" count={pools.length}>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {pools.slice(0, 3).map((e) => (
              <EventCard key={e.id} e={e} />
            ))}
          </div>
          {pools.length > 3 && <LaunchTable events={pools.slice(3, 15)} />}
        </Section>
      )}
    </div>
  );
}

function Stat({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="border-rule p-3 sm:p-4 odd:border-r [&:nth-child(-n+2)]:border-b">
      <dt className="eyebrow">{label}</dt>
      <dd className="mt-1 text-base font-black sm:text-lg">{children}</dd>
    </div>
  );
}

function Section({ title, hint, count, children }: { title: string; hint: string; count: number; children: React.ReactNode }) {
  return (
    <section>
      <div className="mb-4 flex items-end justify-between gap-4 border-b-2 border-ink pb-2">
        <div>
          <h2 className="font-display text-2xl font-semibold leading-none">{title}</h2>
          <p className="mt-1.5 text-sm font-bold text-ink-3">{hint}</p>
        </div>
        <span className="eyebrow whitespace-nowrap">{count} live</span>
      </div>
      <div className="space-y-5">{children}</div>
    </section>
  );
}

function RotationTable({ events }: { events: SignalEvent[] }) {
  const top = events[0];
  return (
    <div className="panel overflow-hidden">
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Sector</th>
              <th className="num hidden lg:table-cell">Mkt cap</th>
              <th className="num">Today vs SOL</th>
              <th className="num">7d vs SOL</th>
              <th>Share</th>
              <th className="num">Score</th>
            </tr>
          </thead>
          <tbody>
            {events.map((e) => {
              const d = e.data as NarrativeEventData;
              const r = d.rotation.find((x) => x.id === d.sectorId);
              const share = r?.share ?? 0;
              const delta = (share - (r?.shareWeekAgo ?? share)) * 100;
              return (
                <tr key={e.id}>
                  <td>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-base font-semibold">{d.label}</span>
                      <span className="hidden text-xs text-ink-3 sm:inline">{d.members.length} tokens</span>
                    </div>
                  </td>
                  <td className="num hidden lg:table-cell">{formatUsd(d.marketCapUsd)}</td>
                  <td className="num">
                    <Signed v={d.dayRelPct} />
                  </td>
                  <td className="num">
                    <Signed v={d.weekRelPct} />
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <div className="h-3 w-16 overflow-hidden sm:w-24 rounded-full border-2 border-ink bg-paper">
                        <div className="h-full bg-sky" style={{ width: `${Math.min(100, share * 100)}%` }} />
                      </div>
                      <span className="font-num text-xs">
                        {(share * 100).toFixed(1)}%{" "}
                        <span className="hidden text-ink-3 xl:inline">
                          ({delta >= 0 ? "+" : "-"}
                          {Math.abs(delta).toFixed(1)} pts)
                        </span>
                      </span>
                    </div>
                  </td>
                  <td className="num">
                    <div className="flex justify-end">
                      <ScoreBadge score={e.score} size={36} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex flex-col gap-2 border-t-2 border-ink bg-sky-soft px-4 py-3 text-sm font-bold sm:flex-row sm:items-center sm:justify-between">
        <p>
          <span className="font-display font-semibold">Why {top.title} leads:</span>{" "}
          <span className="text-ink-2">{top.reasons[0]?.text}</span>
        </p>
        <SourceLink className="shrink-0 text-xs text-ink-3" />
      </div>
    </div>
  );
}

function LaunchTable({ events }: { events: SignalEvent[] }) {
  return (
    <div className="panel overflow-hidden">
      <div className="overflow-x-auto">
        <table className="data-table">
          <thead>
            <tr>
              <th>Token</th>
              <th className="num hidden lg:table-cell">Age</th>
              <th className="num">Liquidity</th>
              <th className="num">6h volume</th>
              <th className="num">Traders 6h</th>
              <th className="num hidden lg:table-cell">Buys</th>
              <th className="num">Score</th>
            </tr>
          </thead>
          <tbody>
            {events.map((e) => {
              const d = e.data as NewPoolEventData;
              const buys = d.buysH6 + d.sellsH6 > 0 ? (d.buysH6 / (d.buysH6 + d.sellsH6)) * 100 : NaN;
              const age = (e.detectedAt - Date.parse(d.createdAt)) / 3.6e6;
              return (
                <tr key={e.id}>
                  <td>
                    <div className="flex items-center gap-2.5">
                      <TokenAvatar src={e.imageUrl} label={e.symbol ?? e.title} size={30} />
                      <div className="max-w-36 truncate sm:max-w-48">
                        <span className="font-display font-semibold">{e.title}</span>{" "}
                        <span className="text-xs text-ink-3">${e.symbol?.toUpperCase()}</span>
                      </div>
                    </div>
                  </td>
                  <td className="num hidden lg:table-cell">{formatHours(age)}</td>
                  <td className="num">{formatUsd(d.reserveUsd)}</td>
                  <td className="num">{formatUsd(d.volumeH6)}</td>
                  <td className="num">{d.uniqueTradersH6.toLocaleString("en-US")}</td>
                  <td className="num hidden lg:table-cell">{formatPct(buys, { signed: false, digits: 0 })}</td>
                  <td className="num">
                    <div className="flex justify-end">
                      <ScoreBadge score={e.score} size={36} />
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="flex justify-end border-t border-rule px-4 py-2 text-xs font-bold text-ink-3">
        <SourceLink />
      </div>
    </div>
  );
}

function Signed({ v }: { v: number }) {
  const cls = Math.abs(v) < 0.5 ? "" : v > 0 ? "bg-mint-soft" : "bg-rose-soft";
  return <span className={`rounded px-1.5 py-0.5 ${cls}`}>{formatPct(v)}</span>;
}
