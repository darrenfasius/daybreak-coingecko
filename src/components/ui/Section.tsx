import type { CSSProperties, ReactNode } from "react";
import { SourceLink, type DataSource } from "../Attribution";
import { ShareButtons } from "./ShareButtons";

export function Section({
  id,
  eyebrow,
  title,
  takeaway,
  actions,
  children,
  className = "",
  source = "coingecko",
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
  source?: DataSource | false;
  badge?: ReactNode;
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
        {takeaway && <p className="mt-1 max-w-prose text-sm leading-relaxed text-text-2">{takeaway}</p>}
      </header>
      <div className="flex-1">{children}</div>
      {source && (
        <footer className="mt-5 flex justify-end">
          <SourceLink source={source} />
        </footer>
      )}
    </section>
  );
}

export function SectionSkeleton({ className = "", height = 280, mobileHeight = height }: { className?: string; height?: number; mobileHeight?: number }) {
  const body = { "--sk-lg": `${height - 120}px`, "--sk-sm": `${mobileHeight - 120}px` } as CSSProperties;
  return (
    <div className={`card p-6 ${className}`} aria-busy="true" aria-label="Loading">
      <div className="skeleton h-3 w-24" />
      <div className="skeleton mt-3 h-5 w-48" />
      <div className="skeleton mt-6 h-(--sk-sm) w-full lg:h-(--sk-lg)" style={body} />
    </div>
  );
}

export function SectionError({ title, className = "" }: { title: string; className?: string }) {
  return (
    <div className={`card flex flex-col justify-center p-6 ${className}`} role="status">
      <p className="eyebrow">{title}</p>
      <p className="mt-2 text-sm text-text-2">This data is temporarily unavailable from CoinGecko. It will refresh automatically.</p>
    </div>
  );
}
