import { describe, expect, it } from "vitest";
import { httpUrl, xHandle } from "../safe-url";

describe("httpUrl", () => {
  it("keeps http and https links", () => {
    expect(httpUrl("https://www.coingecko.com/en/news")).toBe("https://www.coingecko.com/en/news");
    expect(httpUrl("http://example.com/a?b=1")).toBe("http://example.com/a?b=1");
  });

  it("drops script, data and malformed links", () => {
    expect(httpUrl("javascript:alert(1)")).toBeNull();
    expect(httpUrl("JaVaScRiPt:alert(1)")).toBeNull();
    expect(httpUrl("data:text/html,<script>alert(1)</script>")).toBeNull();
    expect(httpUrl("not a url")).toBeNull();
    expect(httpUrl(null)).toBeNull();
  });
});

describe("xHandle", () => {
  it("accepts valid X handles, with or without @", () => {
    expect(xHandle("JupiterExchange")).toBe("JupiterExchange");
    expect(xHandle("@bonk_inu")).toBe("bonk_inu");
  });

  it("rejects anything that isn't a handle", () => {
    expect(xHandle("a/../evil")).toBeNull();
    expect(xHandle("this_handle_is_way_too_long")).toBeNull();
    expect(xHandle("")).toBeNull();
  });
});
