import { formatPrice } from "@/lib/format";
import type { TickerItem } from "@/lib/market/data/overview";
import { DeltaText } from "../ui/Delta";

/** Continuous price strip. Pure CSS animation (pauses on hover, off for reduced motion). */
export function TickerView({ items }: { items: TickerItem[] }) {
  const row = (hidden: boolean) => (
    <ul className="flex shrink-0 items-center" aria-hidden={hidden || undefined}>
      {items.map((t) => (
        <li key={t.id} className="flex items-center gap-2 border-r border-line px-5 text-xs">
          <span className="font-medium text-text-2">{t.symbol}</span>
          <span className="num text-text">{formatPrice(t.price)}</span>
          <DeltaText pct={t.change24h} />
        </li>
      ))}
    </ul>
  );
  return (
    <div className="ticker overflow-hidden border-b border-line bg-surface/60 py-2" aria-label="Top coin prices, 24 hour change">
      <div className="ticker-track flex w-max">
        {row(false)}
        {row(true)}
      </div>
    </div>
  );
}
