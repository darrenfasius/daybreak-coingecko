import { EventCard } from "@/components/EventCard";
import { Mascot } from "@/components/Mascot";
import { listEvents, type SignalEvent } from "@/lib/events";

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

export default async function FeedPage() {
  const events = latestRun(await listEvents({ withinHours: 24, limit: 500 }));
  const movers = events.filter((e) => e.kind === "mover");
  const narratives = events.filter((e) => e.kind === "narrative");
  const pools = events.filter((e) => e.kind === "new_pool");

  if (events.length === 0) {
    return (
      <div className="sticker mx-auto flex max-w-md flex-col items-center gap-3 p-8 text-center">
        <Mascot size={120} mood="sleepy" />
        <h1 className="font-display text-2xl font-bold">No signals yet</h1>
        <p className="font-bold text-ink-2">
          Run <code className="font-num">pnpm ingest</code> to pull the latest Solana data from CoinGecko.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-10">
      <section className="flex flex-col gap-1">
        <h1 className="font-display text-3xl font-bold sm:text-4xl">What&apos;s unusual on Solana right now</h1>
        <p className="max-w-2xl font-bold text-ink-2">
          Every story is ranked by how surprising it is for that asset, measured against its own recent history,
          not by raw size. Each card says why it fired.
        </p>
      </section>
      <Section title="Movers" hint="Tokens trading far outside their 7-day norm" events={movers} />
      <Section title="Narratives" hint="Solana sectors moving apart from SOL" events={narratives} />
      <Section title="New pools" hint="Launches standing out from the last 48h cohort" events={pools.slice(0, 9)} />
    </div>
  );
}

function Section({ title, hint, events }: { title: string; hint: string; events: SignalEvent[] }) {
  if (events.length === 0) return null;
  return (
    <section>
      <div className="mb-3 flex flex-wrap items-baseline gap-x-3">
        <h2 className="font-display text-2xl font-bold">{title}</h2>
        <p className="text-sm font-bold text-ink-3">{hint}</p>
      </div>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {events.map((e) => (
          <EventCard key={e.id} e={e} />
        ))}
      </div>
    </section>
  );
}
