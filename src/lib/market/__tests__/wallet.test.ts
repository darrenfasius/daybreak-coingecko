import { describe, expect, it } from "vitest";
import { buildWalletView, holdersChange, holdingKey, unsellableReason, valueChangeFromPct, type HoldingInput, addressRole, botActivity, botText, roleText, BOT_TRADES } from "../wallet";

const h = (o: Partial<HoldingInput>): HoldingInput => ({
  network: "solana",
  address: o.symbol ?? "x",
  symbol: "X",
  name: "X",
  coingeckoId: null,
  balance: 1,
  priceUsd: 1,
  valueUsd: 100,
  change24hPct: 0,
  reserveUsd: 1e6,
  ...o,
});

describe("valueChangeFromPct", () => {
  it("recovers yesterday's value from today's value and the % move", () => {
    expect(valueChangeFromPct(110, 10)).toBeCloseTo(10, 9);
    expect(valueChangeFromPct(90, -10)).toBeCloseTo(-10, 9);
    expect(valueChangeFromPct(100, null)).toBeNull();
    expect(valueChangeFromPct(100, -100)).toBeNull();
  });
});

describe("buildWalletView", () => {
  const v = buildWalletView([
    h({ symbol: "BONK", valueUsd: 900, change24hPct: -10 }),
    h({ symbol: "SOL", valueUsd: 110, change24hPct: 10 }),
    h({ symbol: "DUST", valueUsd: 0.5, change24hPct: 50 }),
    h({ symbol: "THIN", valueUsd: 20, change24hPct: null, reserveUsd: 2_000 }),
  ]);

  it("drops dust, sorts by value and computes shares", () => {
    expect(v.holdings.map((x) => x.symbol)).toEqual(["BONK", "SOL", "THIN"]);
    expect(v.totalUsd).toBe(1030);
    expect(v.holdings.reduce((s, x) => s + x.share, 0)).toBeCloseTo(1, 9);
  });

  it("sums today's change from price moves", () => {
    expect(v.change24hUsd).toBeCloseTo(-100 + 10, 9);
    expect(v.change24hPct).toBeCloseTo((-90 / (1030 + 90)) * 100, 9);
  });

  it("flags thin liquidity", () => {
    expect(v.holdings.find((x) => x.symbol === "THIN")!.lowLiquidity).toBe(true);
    expect(v.holdings.find((x) => x.symbol === "BONK")!.lowLiquidity).toBe(false);
  });

  it("writes a plain summary with the real numbers", () => {
    expect(v.summary).toBe("This wallet's holdings are down $90 (8.0%) today from price moves. Biggest move: BONK -$100 (-10.0%). 87% of the value is in BONK.");
  });

  it("picks the biggest move by dollars, not by % on a tiny holding", () => {
    const w = buildWalletView([h({ symbol: "BIG", valueUsd: 1_000_000, change24hPct: -3 }), h({ symbol: "TINY", valueUsd: 3, change24hPct: -40 })]);
    expect(w.summary).toContain("Biggest move: BIG");
  });

  it("handles an empty wallet", () => {
    expect(buildWalletView([]).summary).toBe("No holdings worth $1 or more on this network.");
  });
});

describe("unsellableReason", () => {
  const listed = new Map([["WIF", "dogwifhat"]]);
  it("never hides a coin listed on CoinGecko", () => {
    expect(unsellableReason(h({ coingeckoId: "dogwifhat", symbol: "WIF", reserveUsd: 0 }), { isHoneypot: "yes" }, listed)).toBeNull();
  });
  it("hides honeypots flagged by CoinGecko", () => {
    expect(unsellableReason(h({}), { isHoneypot: "yes" }, listed)).toMatch(/honeypot/);
  });
  it("hides unlisted tokens that copy a listed coin's ticker", () => {
    expect(unsellableReason(h({ symbol: "WIF" }), undefined, listed)).toBe("Uses the WIF ticker of dogwifhat, a different coin listed on CoinGecko.");
  });
  it("hides tokens whose pools couldn't return half the claimed value", () => {
    expect(unsellableReason(h({ valueUsd: 2, reserveUsd: 3 }), undefined, listed)).toBe("Its pools hold only $3: selling this $2 stake would return less than half of it.");
    expect(unsellableReason(h({ valueUsd: 2, reserveUsd: null }), undefined, listed)).toMatch(/No trading pool/);
    expect(unsellableReason(h({ valueUsd: 2, reserveUsd: 4 }), undefined, listed)).toBeNull();
  });
  it("hides unlisted tokens whose issuer can freeze transfers", () => {
    expect(unsellableReason(h({}), { freezeAuthority: "yes" }, listed)).toMatch(/freeze/);
    expect(unsellableReason(h({}), { freezeAuthority: "no", isHoneypot: "unknown" }, listed)).toBeNull();
  });
  it("keeps hidden tokens out of the total and says so", () => {
    const fake = h({ symbol: "FAKE", valueUsd: 500 });
    const v = buildWalletView([h({ symbol: "SOL", valueUsd: 100, coingeckoId: "solana" }), fake], new Map(), new Map([[holdingKey(fake), "No trading pool holds any money for it, so it can't be sold."]]));
    expect(v.totalUsd).toBe(100);
    expect(v.hidden).toEqual([{ network: "solana", address: "FAKE", symbol: "FAKE", name: "X", valueUsd: 500, reason: "No trading pool holds any money for it, so it can't be sold." }]);
    expect(v.summary).toMatch(/1 token that can't be sold is left out of the total \(\$500 claimed value\)\.$/);
  });
});

describe("holdersChange", () => {
  it("compares the last and first holder counts", () => {
    expect(holdersChange([{ t: 1, holders: 1000 }, { t: 2, holders: 1050 }])).toBeCloseTo(5, 9);
    expect(holdersChange([{ t: 1, holders: 1000 }])).toBeNull();
  });
});

describe("addressRole", () => {
  const binance = "0x28C6c06298d514Db089934071355E5743bf21d60";
  it("finds an exchange label for the wallet, ignoring address case on EVM", () => {
    const role = addressRole(binance, [{ symbol: "RLUSD", holders: [{ address: binance.toLowerCase(), label: "Hot Wallet" }] }]);
    expect(role).toEqual({ kind: "exchange", label: "Hot Wallet", foundIn: "RLUSD" });
    expect(roleText(role!)).toBe(
      'CoinGecko labels this address "Hot Wallet" among the largest RLUSD holders: an exchange wallet. It holds funds for many customers, so its holdings and profit and loss are not one person\'s.',
    );
  });
  it("ignores labels that say nothing about the owner and keeps looking", () => {
    const sol = "5oNhn2ESFHgg52xiEKBt93cEEnbsoUoekcxXsWpLbHUJ";
    const role = addressRole(sol, [
      { symbol: "BONK", holders: [{ address: sol, label: "Wallet 3" }] },
      { symbol: "JUP", holders: [{ address: sol, label: "Raydium LP" }] },
    ]);
    expect(role).toEqual({ kind: "pool", label: "Raydium LP", foundIn: "JUP" });
  });
  it("compares Solana addresses exactly and returns null when the wallet is not labelled", () => {
    const sol = "5oNhn2ESFHgg52xiEKBt93cEEnbsoUoekcxXsWpLbHUJ";
    expect(addressRole(sol, [{ symbol: "BONK", holders: [{ address: sol.toLowerCase(), label: "Hot Wallet" }] }])).toBeNull();
    expect(addressRole(sol, [{ symbol: "BONK", holders: [{ address: sol, label: null }] }])).toBeNull();
  });
});

describe("botActivity", () => {
  it("flags machine-scale trading and counts the tokens traded", () => {
    const bot = botActivity([
      { buys: 132_977, sells: 374_148 },
      { buys: 0, sells: 0 },
      { buys: 12, sells: null },
    ]);
    expect(bot).toEqual({ trades: 507_137, tokens: 2 });
    expect(botText(bot!)).toContain("507,137 DEX trades across 2 tokens");
  });
  it("does not flag an active person", () => {
    expect(botActivity([{ buys: 1_100, sells: 1_012 }, { buys: 19, sells: 9 }])).toBeNull();
    expect(botActivity([{ buys: BOT_TRADES - 1, sells: 0 }])).toBeNull();
  });
});
