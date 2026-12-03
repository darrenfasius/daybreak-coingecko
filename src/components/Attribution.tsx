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
