import { CheckRow, VerdictPill } from "@/components/ui/Safety";
import type { CoinPage } from "@/lib/market/data/coin";
import type { CheckStatus } from "@/lib/market/solana-safety";

const ORDER: Record<CheckStatus, number> = { fail: 0, caution: 1, pass: 2 };

export function SafetyView({ safety }: { safety: NonNullable<CoinPage["safety"]> }) {
  const checks = [...safety.checks].sort((a, b) => ORDER[a.status] - ORDER[b.status]);
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <VerdictPill verdict={safety.verdict} className="text-xs" />
        <p className="text-[15px] font-medium text-text">{safety.summary}</p>
      </div>
      <ul className="grid gap-x-8 gap-y-2.5 md:grid-cols-2">
        {checks.map((c) => (
          <CheckRow key={c.id} check={c} />
        ))}
      </ul>
      <p className="text-[11px] leading-relaxed text-text-3">
        Mint and freeze authority, the creator&apos;s holding, holder count and trust score come from CoinGecko&apos;s on-chain token data. Passing every check does not make a token a good investment;
        it means none of these common warning signs showed up.
      </p>
    </div>
  );
}
