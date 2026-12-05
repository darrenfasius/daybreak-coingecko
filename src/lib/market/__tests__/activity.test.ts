import { describe, expect, it } from "vitest";
import { buildWhaleWatch, dexName, isTrackerToken, largestTrade, summarizeLiquidity, summarizeLockedSupply, summarizeTraders, summarizeWhales, WHALE_MIN_USD, type TradeInput } from "../activity";

const NOW = Date.UTC(2026, 11, 3, 12);
const at = (hoursAgo: number) => new Date(NOW - hoursAgo * 3_600_000).toISOString();
const trade = (kind: "buy" | "sell", usd: number, hoursAgo = 1, extra: Partial<TradeInput> = {}): TradeInput => ({
  kind,
  volume_in_usd: usd,
  block_timestamp: at(hoursAgo),
  tx_hash: `${kind}${usd}${hoursAgo}`,
  tx_from_address: "HrT2mz3yUNg2APQrVRRc6of7FuSbKDuPpEBzhmcMLU1W",
  pool_dex: "raydium-clmm",
  ...extra,
});

describe("WHALE_MIN_USD", () => {
  it("is one fixed, stated size for every token", () => {
    expect(WHALE_MIN_USD).toBe(10_000);
  });
});

describe("summarizeWhales", () => {
  it("totals big buys and sells and says which side won", () => {
    const s = summarizeWhales([trade("buy", 50_000), trade("buy", 20_000), trade("sell", 15_000), trade("sell", 5_000)], "JUP", 10_000, NOW)!;
    expect(s.buys).toEqual({ count: 2, usd: 70_000 });
    expect(s.sells).toEqual({ count: 1, usd: 15_000 });
    expect(s.net).toBe(55_000);
    expect(s.tone).toBe("up");
    expect(s.text).toBe("JUP DEX trades over $10k in the last 24 hours: 2 buys ($70k) and 1 sell ($15k), $55k more bought than sold.");
    expect(s.biggest[0]).toMatchObject({ kind: "buy", usd: 50_000, wallet: "HrT2…LU1W", dex: "Raydium CLMM" });
  });

  it("leaves out trades CoinGecko flags as anomalous", () => {
    const s = summarizeWhales([trade("buy", 20_000), trade("sell", 900_000, 1, { is_anomalous: true })], "JUP", 10_000, NOW)!;
    expect(s.sells.count).toBe(0);
    expect(s.text).toBe("JUP DEX trades over $10k in the last 24 hours: 1 buy ($20k) and no sells, $20k more bought than sold.");
  });

  it("calls a near-even day even", () => {
    const s = summarizeWhales([trade("buy", 100_000), trade("sell", 95_000)], "JUP", 10_000, NOW)!;
    expect(s.tone).toBe("neutral");
    expect(s.text).toMatch(/about even\.$/);
  });

  it("reports a shorter window when the API's 300-trade cap is hit", () => {
    const many = Array.from({ length: 300 }, (_, i) => trade(i % 2 ? "buy" : "sell", 12_000, (i / 300) * 6));
    expect(summarizeWhales(many, "SOL", 10_000, NOW)!.hours).toBe(6);
  });
  it("measures the capped window from every returned trade, not only the ones it counts", () => {
    const many = [...Array.from({ length: 299 }, (_, i) => trade("buy", 12_000, (i / 299) * 2)), trade("sell", 12_000, 9, { is_anomalous: true })];
    expect(summarizeWhales(many, "SOL", 10_000, NOW)!.hours).toBe(9);
  });

  it("returns null with no big trades", () => {
    expect(summarizeWhales([trade("buy", 100)], "JUP", 10_000, NOW)).toBeNull();
  });
});

describe("summarizeTraders", () => {
  const t = (address: string, pnl: number, buy: number, sell: number, extra = {}) => ({
    address,
    realized_pnl_usd: pnl,
    token_balance: null,
    average_buy_price_usd: 1,
    average_sell_price_usd: 1.2,
    total_buy_usd: buy,
    total_sell_usd: sell,
    ...extra,
  });
  it("sums profit and reads whether top traders are selling or adding", () => {
    const s = summarizeTraders([t("BTRmtKFCu7QSVNHQJiHbn5xVurtPJv6zuDZZmQAYCivf", 180e6, 90e6, 270e6), t("AmTR111111111111111111111111111111115eM", 60e6, 28e6, 89e6)], "JUP")!;
    expect(s.totalProfit).toBe(240e6);
    expect(s.tone).toBe("down");
    expect(s.text).toBe("The 2 most profitable JUP traders have made $240M in profit from it. Together they've sold $359M and bought $118M: mostly taking profit.");
    expect(s.rows[0].who).toBe("BTRm…Civf");
  });
  it("prefers a wallet's label and shows a balance only when positive", () => {
    const s = summarizeTraders([t("x".repeat(40), 5, 100, 100, { label: "Market maker", token_balance: 12 })], "JUP")!;
    expect(s.rows[0]).toMatchObject({ who: "Market maker", holding: 12 });
    expect(s.tone).toBe("neutral");
  });
  it("ignores traders without a realized profit", () => {
    expect(summarizeTraders([t("a".repeat(40), -5, 1, 1)], "JUP")).toBeNull();
  });
});

describe("summarizeLiquidity", () => {
  const pool = (name: string, liq: number | null, dex = "meteora") => ({ address: name, name, dex, liquidityUsd: liq, volume24hUsd: 1000 });
  it("adds up liquidity and names the deepest pool", () => {
    const s = summarizeLiquidity([pool("JUP / SOL", 1.5e6), pool("JUP / USDC", 500e3, "orca"), pool("dead", null)], "JUP", 750e6)!;
    expect(s.total).toBe(2e6);
    expect(s.pools).toBe(2);
    expect(s.level).toBe("moderate");
    expect(summarizeLiquidity([pool("JUP / SOL", 8e6)], "JUP", null)!.level).toBe("deep");
    expect(s.ofMarketCap).toBeCloseTo(2e6 / 750e6, 12);
    expect(s.text).toBe("$2M is available to trade JUP on-chain across 2 pools. The deepest is JUP / SOL on Meteora.");
  });
  it("warns when liquidity is thin", () => {
    expect(summarizeLiquidity([pool("X / SOL", 30e3)], "X", null)!.text).toBe("Only $30k is available to trade X on-chain across 1 pool: even a small trade can move its price a lot.");
    expect(summarizeLiquidity([pool("X / SOL", 200e3)], "X", null)!.level).toBe("thin");
  });
});

describe("summarizeLockedSupply", () => {
  it("groups locked wallets by label and leaves out flagged ones", () => {
    const s = summarizeLockedSupply(
      {
        supply_data: { total_supply: 1000, circulating_supply: 250 },
        non_circulating_wallets: [
          { address: "a", label: "Future Emissions", balance: 430, percentage_of_total_supply: 43 },
          { address: "b", label: "Team", balance: 200, percentage_of_total_supply: 20 },
          { address: "c", label: "Team", balance: 50, percentage_of_total_supply: 5 },
          { address: "d", label: "Team", balance: 1, percentage_of_total_supply: 0.1, anomaly: true },
        ],
      },
      "HYPE",
    )!;
    expect(s.groups).toEqual([
      { label: "Future Emissions", pct: 43, wallets: 1 },
      { label: "Team", pct: 25, wallets: 2 },
    ]);
    expect(s.lockedPct).toBe(68);
    expect(s.circulatingPct).toBe(25);
    expect(s.flagged).toBe(1);
    expect(s.text).toBe("Labelled wallets that aren't circulating yet hold 68% of all HYPE. The largest: Future Emissions (43.0%).");
  });
  it("uses the singular for a single labelled wallet", () => {
    const s = summarizeLockedSupply(
      { supply_data: {}, non_circulating_wallets: [{ address: "0xa", label: "Team", balance: 1, percentage_of_total_supply: 12 }] },
      "ABC",
    )!;
    expect(s.text).toBe("A labelled wallet that isn't circulating yet holds 12% of all ABC. The largest: Team (12.0%).");
  });
  it("returns null when CoinGecko has no locked wallets for the coin", () => {
    expect(summarizeLockedSupply({ supply_data: {}, non_circulating_wallets: [] }, "JUP")).toBeNull();
  });
});

describe("dexName", () => {
  it("reads DEX ids as names", () => {
    expect(dexName("raydium-clmm")).toBe("Raydium CLMM");
    expect(dexName("uniswap_v3")).toBe("Uniswap V3");
    expect(dexName("meteora")).toBe("Meteora");
  });
});

describe("buildWhaleWatch", () => {
  const w = (net: number, biggest = 20_000) =>
    summarizeWhales(net >= 0 ? [trade("buy", 10_000 + net), trade("sell", 10_000), trade("buy", biggest)] : [trade("sell", 10_000 - net), trade("buy", 10_000), trade("sell", biggest)], "X", 10_000, NOW);
  const item = (id: string, symbol: string, whales: ReturnType<typeof w> | null, dexVolume24h = 1e6) => ({ id, symbol, name: symbol, image: null, dexVolume24h, whales });

  it("ranks active tokens by how one-sided big trading was, then lists quiet tokens", () => {
    const ww = buildWhaleWatch([item("jup", "JUP", w(120_000)), item("bonk", "BONK", w(-80_000, 200_000)), item("wif", "WIF", w(30_000)), item("quiet", "QUIET", null, 340_000)], 10_000)!;
    expect(ww.rows.map((r) => r.symbol)).toEqual(["BONK", "JUP", "WIF", "QUIET"]);
    expect(ww.rows[3]).toMatchObject({ active: false, net: 0, dexVolume24h: 340_000, buys: { count: 0, usd: 0 } });
    expect([ww.buying, ww.selling, ww.quiet]).toEqual([2, 1, 1]);
    expect(ww.biggest).toMatchObject({ symbol: "BONK", kind: "sell", usd: 200_000 });
    expect(ww.headline).toBe("Big DEX traders were net buyers of 2 of the 4 most traded Solana tokens; most bought: JUP (+$140k), most sold: BONK (−\u2060$280k).");
  });

  it("says so when no token had a big trade", () => {
    const ww = buildWhaleWatch([item("a", "A", null), item("b", "B", null)], 10_000)!;
    expect(ww.lead).toBe("No DEX trades over $10k on the 2 most traded Solana tokens");
    expect(ww.biggest).toBeNull();
  });

  it("returns null with no tokens to check", () => {
    expect(buildWhaleWatch([], 10_000)).toBeNull();
  });
});

describe("isTrackerToken", () => {
  it("spots stablecoins, staked and wrapped tokens by category", () => {
    expect(isTrackerToken(["Stablecoins", "Solana Ecosystem"])).toBe(true);
    expect(isTrackerToken(["Liquid Staking Tokens"])).toBe(true);
    expect(isTrackerToken(["Wrapped-Tokens"])).toBe(true);
    expect(isTrackerToken(["Decentralized Exchange (DEX)", "Solana Ecosystem", null])).toBe(false);
  });
});

describe("largestTrade", () => {
  it("returns the biggest trade that CoinGecko doesn't flag as anomalous", () => {
    expect(largestTrade([trade("buy", 2_000, 3), trade("sell", 6_900, 5), trade("buy", 50_000, 1, { is_anomalous: true })])).toEqual({ kind: "sell", usd: 6_900, at: NOW - 5 * 3_600_000 });
  });
  it("returns null with no trades", () => {
    expect(largestTrade([])).toBeNull();
  });
});
