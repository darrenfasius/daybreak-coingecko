import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { parsePools } from "../pools";
import { TokenInfoSchema } from "../wallet";

const fixture = (name: string) => JSON.parse(readFileSync(path.join(import.meta.dirname, "fixtures", `${name}.json`), "utf8"));

describe("Solana screen schemas (recorded responses)", () => {
  it.each(["new_pools_screen", "trending_pools"])("parses %s into pools with their base token", (name) => {
    const pools = parsePools(fixture(name));
    expect(pools.length).toBeGreaterThan(0);
    for (const p of pools) {
      expect(p.token.address.length).toBeGreaterThan(30);
      expect(p.token.symbol).toBeTruthy();
      expect(p.createdAt).not.toBeNull();
    }
  });

  it("reads holder spread, creator holding and authorities from token info", () => {
    const t = TokenInfoSchema.parse(fixture("token_info_full")).data.attributes;
    expect(t.coingecko_coin_id).toBe("bonk");
    expect(t.holders?.count).toBeGreaterThan(100_000);
    expect(t.holders?.distribution_percentage?.top_10).toBeGreaterThan(0);
    expect(t.developer_holding_percentage).not.toBeNull();
    expect(t.mint_authority).toBe("no");
  });
});
