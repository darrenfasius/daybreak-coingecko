import type { UnusualItem, UnusualKind, UnusualToday } from "@/lib/market/unusual";

const KIND_LABEL: Record<UnusualKind, string> = {
  narrative: "Narrative",
  stablecoins: "Stablecoins",
  attention: "Attention",
  sentiment: "Sentiment",
};

export function UnusualView({ data }: { data: UnusualToday }) {
  return (
    <div className="space-y-4">
      {data.items.length > 0 ? (
        <ul className={`grid gap-3 ${data.items.length > 1 ? "md:grid-cols-2" : ""}`}>
          {data.items.map((item) => (
            <Item key={item.id} item={item} />
          ))}
        </ul>
      ) : (
        <p className="rounded-xl border border-line bg-bg/40 px-4 py-5 text-sm text-text-2">
          Nothing unusual today. Every narrative, the stablecoin supply and market sentiment are moving within their normal daily range for the past month.
        </p>
      )}
      <p className="text-[11px] leading-relaxed text-text-3">
        A move counts as unusual when it is at least 3 times the usual daily move over the past month, or the biggest one-day move in a month. {data.checked} series
        checked.
      </p>
    </div>
  );
}

function Item({ item }: { item: UnusualItem }) {
  const up = item.tone === "up";
  return (
    <li className="flex gap-3 rounded-xl border border-line bg-bg/40 p-4">
      <span
        aria-hidden
        className={`mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-full text-sm ${up ? "bg-up-soft text-up" : "bg-down-soft text-down"}`}
      >
        {up ? "▲" : "▼"}
      </span>
      <div className="min-w-0">
        <p className="text-[11px] uppercase tracking-[0.12em] text-text-3">{KIND_LABEL[item.kind]}</p>
        <p className="mt-1 text-[15px] leading-snug font-medium text-text">{item.headline}</p>
        <p className="mt-1.5 text-sm leading-relaxed text-text-2">{item.detail}</p>
      </div>
    </li>
  );
}
