import { tokens as t } from "@/lib/design/tokens";

/**
 * Signal logomark: a sticker tile with a quiet line that suddenly spikes,
 * the moment Signal exists to catch. The dot marks the detection.
 */
export function LogoMark({ size = 32 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" aria-hidden>
      <rect x={4} y={4} width={34} height={34} rx={10} fill={t.ink} />
      <rect x={1.5} y={1.5} width={34} height={34} rx={10} fill={t.brand} stroke={t.ink} strokeWidth={3} />
      <path
        d="M7 23 H13 L16 21 L19 25 L23 9 L27 27 L29.5 21 H31"
        fill="none"
        stroke={t.ink}
        strokeWidth={3}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx={23} cy={9} r={3.6} fill={t.sun} stroke={t.ink} strokeWidth={2.5} />
    </svg>
  );
}

export function Logo({ size = 32, className = "" }: { size?: number; className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} />
      <span className="font-display font-semibold tracking-tight" style={{ fontSize: size * 0.72 }}>
        Signal
      </span>
    </span>
  );
}
