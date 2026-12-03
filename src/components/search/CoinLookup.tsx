import { CoinSearchPanel } from "./CoinSearchPanel";

/** Today page widget: look up any coin without opening the header search. */
export function CoinLookup() {
  return (
    <section id="lookup" className="card relative scroll-mt-28 overflow-hidden p-5 sm:p-6">
      <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-accent/10 blur-3xl" />
      <div className="relative grid gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)] lg:gap-10">
        <div>
          <p className="eyebrow">Coin lookup</p>
          <h2 className="mt-1.5 text-lg font-medium tracking-[-0.01em] text-text">Look up any coin</h2>
          <p className="mt-1 max-w-prose text-sm leading-relaxed text-text-2">
            Price, whether holders are growing, who owns the supply, how it compares with Bitcoin, plus CoinGecko AI insights and news, in plain words.
          </p>
        </div>
        <CoinSearchPanel variant="widget" />
      </div>
    </section>
  );
}
