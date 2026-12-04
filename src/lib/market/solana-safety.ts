import { formatUsd } from "../format";

export type YesNo = "yes" | "no" | "unknown" | null | undefined;
export type CheckStatus = "pass" | "caution" | "fail";
export type Verdict = "passed" | "caution" | "red-flags";

export interface SafetyCheck {
  id: "honeypot" | "mint" | "freeze" | "copycat" | "same-name" | "creator" | "holders" | "top10" | "liquidity" | "score";
  status: CheckStatus;
  text: string;
}

export interface SafetyInput {
  symbol: string;
  mintAuthority: YesNo;
  freezeAuthority: YesNo;
  honeypot: YesNo;
  creatorPct: number | null;
  holders: number | null;
  top10Pct: number | null;
  sharedPct?: number | null;
  liquidityUsd: number | null;
  volume24hUsd?: number | null;
  gtScore: number | null;
  gtVerified: boolean | null;
  copies?: string | null;
  sameNameCount?: number;
}

export const SAFETY = {
  creatorFail: 20,
  creatorCaution: 5,
  holdersFail: 100,
  holdersCaution: 1000,
  top10Caution: 80,
  thinLiquidity: 50_000,
  inflatedLiquidity: 5_000_000,
  lowScore: 40,
  notableVolume: 100_000,
} as const;

const pct = (x: number) => (x > 0 && x < 0.1 ? "less than 0.1%" : `${x >= 10 ? Math.round(x) : Math.round(x * 10) / 10}%`);
const count = (n: number) => n.toLocaleString("en-US");
const finite = (x: number | null | undefined): x is number => typeof x === "number" && Number.isFinite(x);

export function safetyChecks(i: SafetyInput): SafetyCheck[] {
  const out: SafetyCheck[] = [];

  if (i.honeypot === "yes") out.push({ id: "honeypot", status: "fail", text: "CoinGecko flags it as a honeypot: buyers may not be able to sell." });
  else if (i.honeypot === "no") out.push({ id: "honeypot", status: "pass", text: "CoinGecko found no sign that selling is blocked." });

  if (i.copies) out.push({ id: "copycat", status: "fail", text: `Uses the ${i.symbol} ticker of ${i.copies}, a different coin listed on CoinGecko.` });
  if (i.sameNameCount && i.sameNameCount > 0)
    out.push({ id: "same-name", status: "caution", text: `${i.sameNameCount + 1} different new tokens use the name ${i.symbol}, so check the address before buying.` });

  if (i.mintAuthority === "yes") out.push({ id: "mint", status: "fail", text: "The issuer can still create more tokens. Normal for bridged tokens, a risk for new ones." });
  else if (i.mintAuthority === "no") out.push({ id: "mint", status: "pass", text: "No one can create more tokens." });

  if (i.freezeAuthority === "yes") out.push({ id: "freeze", status: "fail", text: "The issuer can freeze any holder's tokens, so you may not be able to sell." });
  else if (i.freezeAuthority === "no") out.push({ id: "freeze", status: "pass", text: "No one can freeze your tokens." });

  if (finite(i.creatorPct)) {
    const status: CheckStatus = i.creatorPct >= SAFETY.creatorFail ? "fail" : i.creatorPct >= SAFETY.creatorCaution ? "caution" : "pass";
    out.push({ id: "creator", status, text: i.creatorPct <= 0 ? "The creator holds none of the supply." : `The creator holds ${pct(i.creatorPct)} of the supply.` });
  }

  if (finite(i.holders)) {
    const busy = finite(i.volume24hUsd) && i.volume24hUsd >= SAFETY.notableVolume;
    if (i.holders < SAFETY.holdersFail)
      out.push({
        id: "holders",
        status: "fail",
        text: `Only ${count(i.holders)} ${i.holders === 1 ? "wallet holds" : "wallets hold"} it${busy ? `, yet ${formatUsd(i.volume24hUsd!)} traded in 24 hours` : ""}.`,
      });
    else if (i.holders < SAFETY.holdersCaution) out.push({ id: "holders", status: "caution", text: `Only ${count(i.holders)} wallets hold it.` });
    else out.push({ id: "holders", status: "pass", text: `${count(i.holders)} wallets hold it.` });
  }

  if (finite(i.top10Pct)) {
    const shared = finite(i.sharedPct) && i.sharedPct >= 1 ? `, ${pct(i.sharedPct)} of it in exchange and pool wallets` : "";
    out.push(
      i.top10Pct >= SAFETY.top10Caution
        ? { id: "top10", status: "caution", text: `The 10 largest wallets hold ${pct(i.top10Pct)}${shared || ", which can include trading pools, exchanges or locked team wallets"}.` }
        : { id: "top10", status: "pass", text: `The 10 largest wallets hold ${pct(i.top10Pct)}${shared}.` },
    );
  }

  if (finite(i.liquidityUsd)) {
    if (i.liquidityUsd >= SAFETY.inflatedLiquidity && finite(i.holders) && i.holders < SAFETY.holdersCaution)
      out.push({
        id: "liquidity",
        status: "fail",
        text: `Reports ${formatUsd(i.liquidityUsd)} in liquidity with only ${count(i.holders)} holders, so the pool price is likely inflated.`,
      });
    else if (i.liquidityUsd < SAFETY.thinLiquidity) out.push({ id: "liquidity", status: "caution", text: `Only ${formatUsd(i.liquidityUsd)} in liquidity, so even a small trade moves the price.` });
    else out.push({ id: "liquidity", status: "pass", text: `${formatUsd(i.liquidityUsd)} in liquidity.` });
  }

  if (finite(i.gtScore)) {
    const score = Math.round(i.gtScore);
    const verified = i.gtVerified ? " and verified" : "";
    out.push(
      score < SAFETY.lowScore
        ? { id: "score", status: "caution", text: `Low GeckoTerminal trust score: ${score} out of 100${verified}.` }
        : { id: "score", status: "pass", text: `GeckoTerminal trust score ${score} out of 100${verified}.` },
    );
  } else if (i.gtVerified) out.push({ id: "score", status: "pass", text: "Verified on GeckoTerminal." });

  return out;
}

export function verdictOf(checks: readonly SafetyCheck[]): Verdict {
  if (checks.some((c) => c.status === "fail")) return "red-flags";
  if (checks.some((c) => c.status === "caution")) return "caution";
  return "passed";
}

const RANK: Record<CheckStatus, number> = { fail: 0, caution: 1, pass: 2 };
const PASS_HIGHLIGHT: SafetyCheck["id"][] = ["liquidity", "freeze", "mint", "creator", "holders"];

export function headlineChecks(checks: readonly SafetyCheck[], n = 2): SafetyCheck[] {
  const verdict = verdictOf(checks);
  if (verdict === "passed") return PASS_HIGHLIGHT.map((id) => checks.find((c) => c.id === id)).filter((c): c is SafetyCheck => !!c).slice(0, n);
  return [...checks]
    .filter((c) => c.status !== "pass")
    .sort((a, b) => RANK[a.status] - RANK[b.status])
    .slice(0, n);
}

export function safetySummary(symbol: string, checks: readonly SafetyCheck[]): string {
  const fails = checks.filter((c) => c.status === "fail").length;
  const cautions = checks.filter((c) => c.status === "caution").length;
  if (fails > 0) return `${symbol} shows ${fails} red ${fails === 1 ? "flag" : "flags"}${cautions ? ` and ${cautions} ${cautions === 1 ? "point" : "points"} to watch` : ""}.`;
  if (cautions > 0) return `${symbol} has no red flags, with ${cautions} ${cautions === 1 ? "point" : "points"} to watch.`;
  return `${symbol} passed all ${checks.length} checks.`;
}

export const VERDICT_LABEL: Record<Verdict, string> = { passed: "Passed", caution: "Caution", "red-flags": "Red flags" };

export function screenSummary(verdicts: readonly Verdict[], what: string): string {
  const n = verdicts.length;
  const passed = verdicts.filter((v) => v === "passed").length;
  const caution = verdicts.filter((v) => v === "caution").length;
  const red = verdicts.filter((v) => v === "red-flags").length;
  return `Of ${n} ${what}, ${passed} passed every check, ${caution} ${caution === 1 ? "needs" : "need"} caution and ${red} ${red === 1 ? "shows" : "show"} red flags.`;
}

export function sameNameCounts(symbols: readonly string[]): number[] {
  const seen = new Map<string, number>();
  for (const s of symbols) seen.set(s.toUpperCase(), (seen.get(s.toUpperCase()) ?? 0) + 1);
  return symbols.map((s) => (seen.get(s.toUpperCase()) ?? 1) - 1);
}
