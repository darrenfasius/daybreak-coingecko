/**
 * Signal logomark: three rising bars, like signal strength, with the strongest
 * one lit in the accent color. Monochrome otherwise, so it sits quietly in the
 * terminal UI instead of shouting like an app icon.
 */
export function LogoMark({ size = 20 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden className="shrink-0">
      <rect x="2" y="11" width="4" height="7" rx="1.5" fill="var(--text-3)" />
      <rect x="8" y="7" width="4" height="11" rx="1.5" fill="var(--text-2)" />
      <rect x="14" y="2" width="4" height="16" rx="1.5" fill="var(--accent)" />
    </svg>
  );
}

export function Logo({ size = 20 }: { size?: number }) {
  return (
    <span className="inline-flex items-center gap-2">
      <LogoMark size={size} />
      <span className="font-semibold tracking-[-0.03em] text-text" style={{ fontSize: size * 0.85, lineHeight: 1 }}>
        Signal
      </span>
    </span>
  );
}
