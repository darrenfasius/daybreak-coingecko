import Link from "next/link";

/**
 * Links a coin's name to its Daybreak coin page. `stretch` makes the whole
 * row (the nearest `relative` ancestor) clickable without nesting interactive elements.
 */
export function CoinLink({ id, children, stretch = false, className = "" }: { id: string; children: React.ReactNode; stretch?: boolean; className?: string }) {
  return (
    <Link
      href={`/coin/${encodeURIComponent(id)}`}
      prefetch={false}
      className={`rounded-sm decoration-line-strong underline-offset-2 hover:underline ${stretch ? "after:absolute after:inset-0 after:content-['']" : ""} ${className}`}
    >
      {children}
    </Link>
  );
}
