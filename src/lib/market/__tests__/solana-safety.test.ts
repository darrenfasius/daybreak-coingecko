import { describe, expect, it } from "vitest";
import { headlineChecks, safetyChecks, safetySummary, sameNameCounts, screenSummary, verdictOf, type SafetyInput } from "../solana-safety";

const bonk: SafetyInput = {
  symbol: "BONK",
  mintAuthority: "no",
  freezeAuthority: "no",
  honeypot: "unknown",
  creatorPct: 0,
  holders: 1_015_157,
  top10Pct: 40.68,
  liquidityUsd: 12_400_000,
  gtScore: 59.8,
  gtVerified: true,
};

const status = (i: SafetyInput) => Object.fromEntries(safetyChecks(i).map((c) => [c.id, c.status]));

describe("safetyChecks", () => {
  it("passes an established token on every check and skips an unknown honeypot result", () => {
    const checks = safetyChecks(bonk);
    expect(checks.map((c) => c.id)).toEqual(["mint", "freeze", "creator", "holders", "top10", "liquidity", "score"]);
    expect(verdictOf(checks)).toBe("passed");
    expect(checks.find((c) => c.id === "holders")!.text).toBe("1,015,157 wallets hold it.");
    expect(checks.find((c) => c.id === "score")!.text).toBe("GeckoTerminal trust score 60 out of 100 and verified.");
  });

  it("flags a launch where the creator holds most of the supply and few wallets trade a lot", () => {
    const pqm: SafetyInput = { symbol: "PQM", mintAuthority: "no", freezeAuthority: "no", honeypot: "unknown", creatorPct: 93.38, holders: 24, top10Pct: 97.16, liquidityUsd: 219_139, volume24hUsd: 13_414_239, gtScore: 29, gtVerified: false };
    const checks = safetyChecks(pqm);
    expect(verdictOf(checks)).toBe("red-flags");
    expect(status(pqm)).toMatchObject({ creator: "fail", holders: "fail", top10: "caution", score: "caution", liquidity: "pass" });
    expect(checks.find((c) => c.id === "creator")!.text).toBe("The creator holds 93% of the supply.");
    expect(checks.find((c) => c.id === "holders")!.text).toBe("Only 24 wallets hold it, yet $13.4M traded in 24 hours.");
    expect(headlineChecks(checks).map((c) => c.id)).toEqual(["creator", "holders"]);
  });

  it("calls out liquidity that is too large for the number of holders", () => {
    const monero: SafetyInput = { symbol: "MONERO", mintAuthority: null, freezeAuthority: null, honeypot: "unknown", creatorPct: null, holders: 208, top10Pct: 100, liquidityUsd: 1_236_251_905, gtScore: 65, gtVerified: false };
    const liq = safetyChecks(monero).find((c) => c.id === "liquidity")!;
    expect(liq.status).toBe("fail");
    expect(liq.text).toBe("Reports $1.24B in liquidity with only 208 holders, so the pool price is likely inflated.");
  });

  it("marks a fresh token with a pool-heavy top 10 as caution, not a red flag", () => {
    const gold: SafetyInput = { symbol: "Gold", mintAuthority: "no", freezeAuthority: "no", honeypot: "unknown", creatorPct: 0, holders: 2008, top10Pct: 89.82, liquidityUsd: 157_899, gtScore: 80, gtVerified: false };
    const checks = safetyChecks(gold);
    expect(verdictOf(checks)).toBe("caution");
    expect(checks.find((c) => c.id === "top10")!.text).toBe("The 10 largest wallets hold 90%, which can include trading pools, exchanges or locked team wallets.");
  });

  it("fails mint, freeze, honeypot and copycat checks with plain reasons", () => {
    const bad = safetyChecks({ ...bonk, symbol: "XMR", mintAuthority: "yes", freezeAuthority: "yes", honeypot: "yes", copies: "Monero" });
    expect(bad.filter((c) => c.status === "fail").map((c) => c.id)).toEqual(["honeypot", "copycat", "mint", "freeze"]);
    expect(bad.find((c) => c.id === "copycat")!.text).toBe("Uses the XMR ticker of Monero, a different coin listed on CoinGecko.");
    expect(safetyChecks({ ...bonk, honeypot: "no" })[0]).toMatchObject({ id: "honeypot", status: "pass" });
  });

  it("grades thin liquidity, small holder bases and creator stakes in steps", () => {
    expect(status({ ...bonk, liquidityUsd: 19_874 }).liquidity).toBe("caution");
    expect(status({ ...bonk, holders: 988 }).holders).toBe("caution");
    expect(status({ ...bonk, creatorPct: 5 }).creator).toBe("caution");
    expect(status({ ...bonk, creatorPct: 20 }).creator).toBe("fail");
    expect(safetyChecks({ ...bonk, creatorPct: 0.04 }).find((c) => c.id === "creator")!.text).toBe("The creator holds less than 0.1% of the supply.");
  });

  it("names the exchange and pool share inside the top 10 when it is known", () => {
    const top = safetyChecks({ ...bonk, top10Pct: 38, sharedPct: 25.3 }).find((c) => c.id === "top10")!;
    expect(top.text).toBe("The 10 largest wallets hold 38%, 25% of it in exchange and pool wallets.");
  });

  it("leaves out checks whose data is missing", () => {
    const none = safetyChecks({ symbol: "X", mintAuthority: null, freezeAuthority: "unknown", honeypot: null, creatorPct: null, holders: null, top10Pct: null, liquidityUsd: null, gtScore: null, gtVerified: null });
    expect(none).toEqual([]);
    expect(verdictOf(none)).toBe("passed");
  });
});

describe("screen helpers", () => {
  it("counts other tokens that share a name, ignoring case", () => {
    expect(sameNameCounts(["MEEBO", "QRL", "meebo", "FSD"])).toEqual([1, 0, 1, 0]);
  });

  it("sums up one token's checks", () => {
    expect(safetySummary("BONK", safetyChecks(bonk))).toBe("BONK passed all 7 checks.");
    expect(safetySummary("BONK", safetyChecks({ ...bonk, liquidityUsd: 30_000 }))).toBe("BONK has no red flags, with 1 point to watch.");
    expect(safetySummary("X", safetyChecks({ ...bonk, symbol: "X", creatorPct: 50, holders: 500, liquidityUsd: 200_000 }))).toBe("X shows 1 red flag and 1 point to watch.");
  });

  it("summarizes a screened list in one sentence", () => {
    expect(screenSummary(["passed", "caution", "red-flags", "red-flags"], "new tokens")).toBe("Of 4 new tokens, 1 passed every check, 1 needs caution and 2 show red flags.");
  });
});
