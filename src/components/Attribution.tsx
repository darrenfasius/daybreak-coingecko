/**
 * CoinGecko attribution, following https://brand.coingecko.com/resources/attribution-guide
 * Price and on-chain data both come from the CoinGecko API, so we use the
 * "Data powered by CoinGecko API" / "Source: CoinGecko" wordings, placed next to the data.
 */
export const COINGECKO_API_URL = "https://www.coingecko.com/en/api/?utm_source=daybreak&utm_medium=referral";
export const COINGECKO_URL = "https://www.coingecko.com/?utm_source=daybreak&utm_medium=referral";

const link = "text-text-2 underline decoration-line-strong underline-offset-[3px] transition-colors hover:text-text hover:decoration-text-3";

export function Attribution({ className = "" }: { className?: string }) {
  return (
    <p className={`text-xs text-text-3 ${className}`}>
      Data powered by{" "}
      <a href={COINGECKO_API_URL} target="_blank" rel="noopener" className={link}>
        CoinGecko API
      </a>
    </p>
  );
}

/** Compact attribution placed next to a single data set (cards, charts, tables). */
export function SourceLink({ className = "" }: { className?: string }) {
  return (
    <span className={`text-[11px] text-text-3 ${className}`}>
      Source:{" "}
      <a href={COINGECKO_URL} target="_blank" rel="noopener" className={link}>
        CoinGecko
      </a>
    </span>
  );
}
