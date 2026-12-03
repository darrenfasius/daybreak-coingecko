import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import {
  CategorySchema,
  CoinMarketSchema,
  DefiSchema,
  FearGreedSchema,
  GainersLosersSchema,
  GlobalSchema,
  InsightsSchema,
  MarketCapChartSchema,
  MarketChartSchema,
  NewCoinsSchema,
  NewsSchema,
  RwaChartSchema,
  RwaMarketSchema,
  TreasurySchema,
  EntitySchema,
  TreasuryTxSchema,
  TrendingSchema,
  UnderlyingSchema,
} from "../market";
import { TokenInfoSchema, WalletBalancesSchema, WalletPnlSchema } from "../wallet";

/** Recorded real responses (pnpm fixtures). These tests fail if CoinGecko changes a shape we rely on. */
const fixture = (name: string) => JSON.parse(readFileSync(path.join(import.meta.dirname, "fixtures", `${name}.json`), "utf8"));

const cases: [string, z.ZodTypeAny][] = [
  ["global", GlobalSchema],
  ["market_cap_chart", MarketCapChartSchema],
  ["fear_greed", FearGreedSchema],
  ["defi", DefiSchema],
  ["coin_markets", z.array(CoinMarketSchema)],
  ["coin_chart", MarketChartSchema],
  ["gainers_losers", GainersLosersSchema],
  ["new_coins", NewCoinsSchema],
  ["categories", z.array(CategorySchema)],
  ["trending", TrendingSchema],
  ["underlyings", z.array(UnderlyingSchema)],
  ["insights", InsightsSchema],
  ["news", NewsSchema],
  ["rwa_markets", z.array(RwaMarketSchema)],
  ["rwa_chart", RwaChartSchema],
  ["treasury", TreasurySchema],
  ["entities", z.array(EntitySchema)],
  ["treasury_tx", TreasuryTxSchema],
  ["wallet_balances", WalletBalancesSchema],
  ["wallet_pnl", WalletPnlSchema],
  ["wallet_pnl_traded", WalletPnlSchema],
  ["token_info", TokenInfoSchema],
];

describe("CoinGecko response schemas", () => {
  for (const [name, schema] of cases) {
    it(`parses ${name}`, () => {
      const r = schema.safeParse(fixture(name));
      if (!r.success) throw new Error(JSON.stringify(r.error.issues.slice(0, 3), null, 2));
      expect(r.success).toBe(true);
    });
  }

  it("wallet PnL lists each token flat, with its network", () => {
    const p = WalletPnlSchema.parse(fixture("wallet_pnl_traded")).data.attributes;
    expect(p.total_tokens).toBeGreaterThan(0);
    expect(p.token_stats.length).toBeGreaterThan(0);
    expect(p.token_stats[0].network).toBeTruthy();
    expect(Number.isFinite(p.token_stats[0].realized_pnl_usd)).toBe(true);
  });

  it("token info reads authority and honeypot flags as yes, no or unknown", () => {
    const t = TokenInfoSchema.parse(fixture("token_info")).data.attributes;
    expect(t.freeze_authority).toBe("yes");
    expect(["yes", "no", "unknown", null, undefined]).toContain(t.is_honeypot);
  });

  it("global carries the fear & greed index and BTC dominance", () => {
    const g = GlobalSchema.parse(fixture("global")).data;
    expect(g.fear_and_greed_index?.value).toBeGreaterThanOrEqual(0);
    expect(g.market_cap_percentage.btc).toBeGreaterThan(0);
  });
});
