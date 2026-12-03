import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { CoinDetailSchema, HoldersChartSchema, InsightsSchema, NewsSchema, onchainToken, SearchSchema, TopHoldersSchema } from "../coin";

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
