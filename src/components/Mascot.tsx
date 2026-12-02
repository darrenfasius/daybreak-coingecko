import { tokens as t } from "@/lib/design/tokens";

/**
 * "Pip", Signal's mascot: a round lavender listener with a little dish antenna
 * that catches market signals. Original artwork, drawn inline.
 */
export function Mascot({
  size = 96,
  mood = "happy",
  className,
}: {
  size?: number;
  mood?: "happy" | "curious" | "sleepy";
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={className}
      role="img"
      aria-label="Pip, the Signal mascot"
    >
      {/* signal rings */}
      <path d="M86 14 q10 6 12 18" fill="none" stroke={t.ink} strokeWidth={4} strokeLinecap="round" />
      <path d="M92 6 q16 9 18 28" fill="none" stroke={t.ink} strokeWidth={4} strokeLinecap="round" opacity={0.5} />
      {/* antenna */}
      <path d="M66 38 L78 22" stroke={t.ink} strokeWidth={5} strokeLinecap="round" />
      <circle cx={80} cy={20} r={7} fill={t.sun} stroke={t.ink} strokeWidth={4} />
      {/* body shadow */}
      <ellipse cx={64} cy={78} rx={42} ry={36} fill={t.ink} />
      {/* body */}
      <ellipse cx={60} cy={74} rx={42} ry={36} fill={t.lavender} stroke={t.ink} strokeWidth={5} />
      {/* belly */}
      <ellipse cx={60} cy={88} rx={22} ry={14} fill={t.lavenderSoft} />
      {/* eyes */}
      {mood === "sleepy" ? (
        <>
          <path d="M40 68 q6 5 12 0" fill="none" stroke={t.ink} strokeWidth={4.5} strokeLinecap="round" />
          <path d="M68 68 q6 5 12 0" fill="none" stroke={t.ink} strokeWidth={4.5} strokeLinecap="round" />
        </>
      ) : (
        <>
          <ellipse cx={46} cy={66} rx={6} ry={mood === "curious" ? 8 : 7} fill={t.ink} />
          <ellipse cx={74} cy={66} rx={6} ry={7} fill={t.ink} />
          <circle cx={48} cy={63} r={2} fill={t.card} />
          <circle cx={76} cy={63} r={2} fill={t.card} />
        </>
      )}
      {/* cheeks */}
      <ellipse cx={36} cy={78} rx={6} ry={3.5} fill={t.rose} opacity={0.8} />
      <ellipse cx={84} cy={78} rx={6} ry={3.5} fill={t.rose} opacity={0.8} />
      {/* mouth */}
      {mood === "curious" ? (
        <circle cx={60} cy={80} r={4} fill={t.ink} />
      ) : (
        <path d="M53 78 q7 7 14 0" fill="none" stroke={t.ink} strokeWidth={4.5} strokeLinecap="round" />
      )}
      {/* feet */}
      <ellipse cx={44} cy={108} rx={10} ry={5} fill={t.sky} stroke={t.ink} strokeWidth={4} />
      <ellipse cx={76} cy={108} rx={10} ry={5} fill={t.sky} stroke={t.ink} strokeWidth={4} />
    </svg>
  );
}
