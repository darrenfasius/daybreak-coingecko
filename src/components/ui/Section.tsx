import type { ReactNode } from "react";
import { SourceLink } from "../Attribution";
import { ShareButtons } from "./ShareButtons";

/**
 * Frame for every Today section: a label, a title, and a one-sentence takeaway
 * so the reader knows what the numbers mean before reading them.
 */
export function Section({
  id,
  eyebrow,
  title,
  takeaway,
  actions,
  children,
  className = "",
  source = true,
  badge,
  shareName,
}: {
  id?: string;
  eyebrow: string;
  title: string;
  takeaway?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
  source?: boolean;
  /** Shown above the eyebrow, e.g. the coin a card is about, so a shared image keeps its context. */
  badge?: ReactNode;
  /** File name for the shared image; defaults to the title. */
  shareName?: string;
}) {
  return (
    <section id={id} className={`card flex min-w-0 scroll-mt-28 flex-col p-5 sm:p-6 ${className}`}>
      <header className="mb-5">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            {badge && <div className="mb-3">{badge}</div>}
            <p className="eyebrow">{eyebrow}</p>
            <h2 className="mt-1.5 text-lg font-medium tracking-[-0.01em] text-text">{title}</h2>
          </div>
          <div className="flex shrink-0 flex-wrap items-start justify-end gap-2">
            {actions}
            <ShareButtons name={shareName ?? title} />
          </div>
        </div>
        {/* Full width under the title, so it doesn't wrap into a narrow column beside the buttons on phones. */}
        {takeaway && <p className="mt-1 max-w-prose text-sm leading-relaxed text-text-2">{takeaway}</p>}
      </header>
      <div className="flex-1">{children}</div>
      {source && (
        <footer className="mt-5 flex justify-end">
          <SourceLink />
        </footer>
      )}
    </section>
  );
}

export function SectionSkeleton({ className = "", height = 280 }: { className?: string; height?: number }) {
  return (
    <div className={`card p-6 ${className}`} aria-busy="true" aria-label="Loading">
      <div className="skeleton h-3 w-24" />
      <div className="skeleton mt-3 h-5 w-48" />
      <div className="skeleton mt-6 w-full" style={{ height: height - 120 }} />
    </div>
  );
}

/** Shown in place of a section when its data source fails, instead of breaking the page. */
export function SectionError({ title, className = "" }: { title: string; className?: string }) {
  return (
    <div className={`card flex flex-col justify-center p-6 ${className}`} role="status">
      <p className="eyebrow">{title}</p>
      <p className="mt-2 text-sm text-text-2">This data is temporarily unavailable from CoinGecko. It will refresh automatically.</p>
    </div>
  );
}
