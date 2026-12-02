/**
 * CoinGecko attribution, following https://brand.coingecko.com/resources/attribution-guide
 * Signal's price and on-chain data both come from the CoinGecko API, so we use
 * the "Powered by CoinGecko API" / "Source: CoinGecko" wordings that cover both.
 */
export const COINGECKO_API_URL = "https://www.coingecko.com/en/api/?utm_source=signal&utm_medium=referral";
export const COINGECKO_URL = "https://www.coingecko.com/?utm_source=signal&utm_medium=referral";

export function Attribution({ className = "" }: { className?: string }) {
  return (
    <p className={`text-sm font-bold text-ink-2 ${className}`}>
      Data powered by{" "}
      <a href={COINGECKO_API_URL} target="_blank" rel="noopener" className="underline decoration-2 underline-offset-2 hover:text-ink">
        CoinGecko API
      </a>
    </p>
  );
}

/** Compact attribution placed next to a single data set (cards, tables). */
export function SourceLink({ className = "" }: { className?: string }) {
  return (
    <span className={className}>
      Source:{" "}
      <a href={COINGECKO_URL} target="_blank" rel="noopener" className="underline decoration-2 underline-offset-2 hover:text-ink">
        CoinGecko
      </a>
    </span>
  );
}
