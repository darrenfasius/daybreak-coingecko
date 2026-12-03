import { CoinIcon } from "../ui/CoinIcon";

/** Coin logo, name and ticker: heads every card on a coin page so a shared image says which coin it is. */
export function CoinBadge({ image, name, symbol, size = "sm" }: { image: string | null; name: string; symbol: string; size?: "sm" | "lg" }) {
  const lg = size === "lg";
  return (
    <span className={`inline-flex items-center rounded-full border border-line bg-bg/50 ${lg ? "gap-2.5 py-1 pl-1 pr-3.5" : "gap-2 py-0.5 pl-0.5 pr-2.5"}`}>
      <CoinIcon src={image} symbol={symbol} size={lg ? 26 : 20} />
      <span className={`font-medium text-text ${lg ? "text-sm" : "text-xs"}`}>{name}</span>
      <span className={`num text-text-3 ${lg ? "text-xs" : "text-[11px]"}`}>{symbol}</span>
    </span>
  );
}
