/**
 * Daybreak logomark: a half sun rising over a flat horizon. The sun is warm amber,
 * the one warm accent in the brand; the horizon is the quiet line of the market at dawn.
 * Two short rays above the sun suggest light breaking without turning into clip art.
 */
export function LogoMark({ size = 20, idSuffix = "" }: { size?: number; idSuffix?: string }) {
  const gid = `daybreak-sun${idSuffix}`;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden className="shrink-0">
      <defs>
        <linearGradient id={gid} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#ffd27a" />
          <stop offset="100%" stopColor="#ff8a4c" />
        </linearGradient>
      </defs>
      {/* sun: half disc sitting on the horizon */}
      <path d="M5 16.5a7 7 0 0 1 14 0z" fill={`url(#${gid})`} />
      {/* horizon */}
      <path d="M2 16.5h20" stroke="var(--text)" strokeWidth="1.6" strokeLinecap="round" />
      {/* reflection */}
      <path d="M7.5 19.75h9" stroke="var(--text-3)" strokeWidth="1.6" strokeLinecap="round" />
      {/* first light */}
      <path d="M12 4.25v1.75M5.9 6.9l1.2 1.2M18.1 6.9l-1.2 1.2" stroke="#ffb35c" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}

/** `collapse` hides the wordmark on phone widths, leaving the mark. */
export function Logo({ size = 20, idSuffix = "", collapse = false }: { size?: number; idSuffix?: string; collapse?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark size={size * 1.1} idSuffix={idSuffix} />
      <span className={`font-semibold tracking-[-0.03em] text-text ${collapse ? "hidden sm:inline" : ""}`} style={{ fontSize: size * 0.85, lineHeight: 1 }}>
        Daybreak
      </span>
    </span>
  );
}
