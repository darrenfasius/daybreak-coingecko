import { VERDICT_LABEL, type CheckStatus, type SafetyCheck, type Verdict } from "@/lib/market/solana-safety";

const VERDICT_STYLE: Record<Verdict, string> = {
  passed: "bg-up-soft text-up",
  caution: "bg-warn-soft text-warn",
  "red-flags": "bg-down-soft text-down",
};

const MARK: Record<CheckStatus, { glyph: string; style: string; label: string }> = {
  pass: { glyph: "✓", style: "bg-up-soft text-up", label: "Passed" },
  caution: { glyph: "!", style: "bg-warn-soft text-warn", label: "Caution" },
  fail: { glyph: "✕", style: "bg-down-soft text-down", label: "Red flag" },
};

export function VerdictPill({ verdict, className = "" }: { verdict: Verdict; className?: string }) {
  return <span className={`inline-flex shrink-0 items-center rounded-full px-2.5 py-0.5 text-[11px] font-medium ${VERDICT_STYLE[verdict]} ${className}`}>{VERDICT_LABEL[verdict]}</span>;
}

export function CheckRow({ check, compact = false }: { check: SafetyCheck; compact?: boolean }) {
  const m = MARK[check.status];
  return (
    <li className={`flex gap-2.5 ${compact ? "text-xs" : "text-sm"} leading-snug`}>
      <span
        role="img"
        aria-label={m.label}
        className={`mt-px flex shrink-0 items-center justify-center rounded-full font-semibold ${compact ? "size-4 text-[9px]" : "size-5 text-[10px]"} ${m.style}`}
      >
        {m.glyph}
      </span>
      <span className={check.status === "pass" ? "text-text-2" : "text-text"}>{check.text}</span>
    </li>
  );
}
