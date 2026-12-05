import Link from "next/link";

export function CoinLink({
  id,
  children,
  stretch = false,
  decorative = false,
  className = "",
}: {
  id: string;
  children: React.ReactNode;
  stretch?: boolean;
  /** A second link to a page already linked next to it (such as a coin icon): kept out of the tab order and the accessibility tree. */
  decorative?: boolean;
  className?: string;
}) {
  return (
    <Link
      href={`/coin/${encodeURIComponent(id)}`}
      prefetch={false}
      tabIndex={decorative ? -1 : undefined}
      aria-hidden={decorative || undefined}
      className={`rounded-sm decoration-line-strong underline-offset-2 hover:underline ${stretch ? "after:absolute after:inset-0 after:content-['']" : ""} ${className}`}
    >
      {children}
    </Link>
  );
}
