import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  CoinDetailSchema,
  HoldersChartSchema,
  InsightsSchema,
  NewsSchema,
  onchainToken,
  OnchainTokensSchema,
  SearchSchema,
  SupplyBreakdownSchema,
  TokenPoolsSchema,
  TokenTradesSchema,
  TopHoldersSchema,
  TopTradersSchema,
} from "../coin";

const fixture = (name: string) => JSON.parse(readFileSync(path.join(import.meta.dirname, "fixtures", `${name}.json`), "utf8"));

describe("coin page schemas (recorded responses)", () => {
  it.each([
    ["search", SearchSchema],
    ["coin_detail", CoinDetailSchema],
    ["coin_insights", InsightsSchema],
    ["coin_news", NewsSchema],
    ["top_holders", TopHoldersSchema],
    ["holders_chart", HoldersChartSchema],
  ] as const)("parses %s", (name, schema) => {
    const r = schema.safeParse(fixture(name));
    if (!r.success) throw new Error(JSON.stringify(r.error.issues.slice(0, 3), null, 2));
    expect(r.success).toBe(true);
  });

  it("finds the on-chain network from the GeckoTerminal URL", () => {
    const d = CoinDetailSchema.parse(fixture("coin_detail"));
    expect(onchainToken(d)).toEqual({ network: "solana", address: "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN" });
    expect(onchainToken({ asset_platform_id: null, detail_platforms: { "": { contract_address: "", geckoterminal_url: null } } })).toBeNull();
    expect(
      onchainToken({ asset_platform_id: "ethereum", detail_platforms: { ethereum: { contract_address: "0xabc", geckoterminal_url: "https://www.geckoterminal.com/eth/tokens/0xabc" } } }),
    ).toEqual({ network: "eth", address: "0xabc" });
  });
});

describe("supply, traders, trades, pools schemas", () => {
  it("parses a supply breakdown with labelled locked wallets, and one without", () => {
    const hype = SupplyBreakdownSchema.parse(fixture("supply_breakdown"));
    expect(hype.non_circulating_wallets.length).toBeGreaterThan(0);
    expect(hype.non_circulating_wallets[0].label).toBeTruthy();
    expect(SupplyBreakdownSchema.parse(fixture("supply_breakdown_empty")).non_circulating_wallets).toEqual([]);
  });
  it("parses top traders, turning long decimal strings into numbers", () => {
    const t = TopTradersSchema.parse(fixture("top_traders")).data.attributes.traders;
    expect(t.length).toBeGreaterThan(0);
    expect(typeof t[0].realized_pnl_usd).toBe("number");
    expect(t[0].realized_pnl_usd).toBeGreaterThan(0);
  });
  it("parses token trades", () => {
    const d = TokenTradesSchema.parse(fixture("token_trades")).data;
    expect(d.length).toBeGreaterThan(0);
    expect(["buy", "sell"]).toContain(d[0].attributes.kind);
    expect(d[0].attributes.volume_in_usd).toBeGreaterThan(10000);
  });
  it("parses token pools with their DEX and liquidity", () => {
    const p = TokenPoolsSchema.parse(fixture("token_pools")).data;
    expect(p[0].relationships?.dex?.data.id).toBeTruthy();
    expect(p[0].attributes.reserve_in_usd).toBeGreaterThan(0);
  });
});

describe("on-chain tokens schema", () => {
  it("parses 24h DEX volume for several tokens in one response", () => {
    const d = OnchainTokensSchema.parse(fixture("onchain_tokens")).data;
    expect(d.length).toBe(2);
    expect(typeof d[0].attributes.volume_usd?.h24).toBe("number");
    expect(d[0].attributes.volume_usd!.h24!).toBeGreaterThan(0);
  });
});
