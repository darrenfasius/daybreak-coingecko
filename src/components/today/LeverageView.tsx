import { formatSignedUsd, formatUsd } from "@/lib/format";
import type { Leverage } from "@/lib/market/data/sections";
import { PositioningMap } from "../charts/PositioningMap";
import { Delta, DeltaText } from "../ui/Delta";

export function LeverageView({ data }: { data: Leverage }) {
  return (
    <div className="space-y-5">
      <dl className="grid grid-cols-2 gap-4">
        <div>
          <dt className="text-[11px] text-text-3">Open interest, top {data.coins} coins</dt>
          <dd className="mt-0.5 flex flex-wrap items-baseline gap-x-2 gap-y-1">
            <span className="num text-xl tracking-tight">{formatUsd(data.total)}</span>
            <Delta pct={data.change24hPct} />
          </dd>
          <dd className="num text-[11px] text-text-3">{formatSignedUsd(data.change24hAbs)} in 24h</dd>
        </div>
        <div>
          <dt className="text-[11px] text-text-3">Funding rate (avg, per 8h)</dt>
          <dd className="num mt-0.5 text-xl tracking-tight">{data.weightedFunding.toFixed(4)}%</dd>
          <dd className="text-[11px] text-text-3">{data.fundingText}</dd>
        </div>
      </dl>

      <PositioningMap
        points={data.rows.slice(0, 8).map((r) => ({
          id: r.id,
          label: r.symbol,
          priceChangePct: r.priceChange24hPct,
          oiChangePct: r.oiChange24hPct,
          openInterest: r.openInterest,
        }))}
        market={{ priceChangePct: data.priceChange24hPct, oiChangePct: data.change24hPct }}
      />

      <div className="-mx-1 overflow-x-auto">
        <table className="w-full min-w-[360px] text-sm">
          <thead>
            <tr className="text-left text-[11px] text-text-3">
              <th className="px-1 pb-2 font-normal">Coin</th>
              <th className="px-1 pb-2 text-right font-normal">Open interest</th>
              <th className="px-1 pb-2 text-right font-normal">OI 24h</th>
              <th className="px-1 pb-2 text-right font-normal">Funding</th>
            </tr>
          </thead>
          <tbody>
            {data.rows.slice(0, 5).map((r) => (
              <tr key={r.id} className="border-t border-line" title={r.reading.detail}>
                <td className="px-1 py-1.5 font-medium text-text">{r.symbol}</td>
                <td className="num px-1 py-1.5 text-right text-text-2">{formatUsd(r.openInterest)}</td>
                <td className="px-1 py-1.5 text-right">
                  <DeltaText pct={r.oiChange24hPct} />
                </td>
                <td className="num px-1 py-1.5 text-right text-text-2">{Number.isFinite(r.fundingRate) ? `${r.fundingRate.toFixed(4)}%` : "n/a"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-[11px] leading-relaxed text-text-3">
        CoinGecko doesn&apos;t publish liquidations, so a big open-interest drop with falling prices is read as forced selling, not counted as liquidations.
      </p>
    </div>
  );
}
