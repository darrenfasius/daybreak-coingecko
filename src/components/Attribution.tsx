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

export const GECKOTERMINAL_URL = "https://www.geckoterminal.com/?utm_source=daybreak&utm_medium=referral";

export type DataSource = "coingecko" | "onchain" | "both";

export function SourceLink({ source = "coingecko", className = "" }: { source?: DataSource; className?: string }) {
  const coingecko = (
    <a href={COINGECKO_URL} target="_blank" rel="noopener" className={link}>
      CoinGecko
    </a>
  );
  const geckoterminal = (
    <a href={GECKOTERMINAL_URL} target="_blank" rel="noopener" className={link}>
      GeckoTerminal
    </a>
  );
  return (
    <span className={`text-[11px] text-text-3 ${className}`}>
      {source === "onchain" ? <>On-chain data: {geckoterminal}</> : <>Source: {coingecko}</>}
      {source === "both" && <>, on-chain data: {geckoterminal}</>}
    </span>
  );
}
