import { describe, expect, it } from "vitest";
import { clientId, ruleFor, windowStart } from "../rate-limit";

const params = (q = "") => new URLSearchParams(q);

describe("ruleFor", () => {
  it("limits only routes that trigger fresh CoinGecko calls", () => {
    expect(ruleFor("/api/search", params())?.limit).toBe(60);
    expect(ruleFor("/api/img", params())?.limit).toBe(240);
    expect(ruleFor("/coin/bonk", params())?.bucket).toBe("coin");
    expect(ruleFor("/wallet", params("address=abc"))?.limit).toBe(15);
    expect(ruleFor("/briefing", params("coin=bonk"))?.bucket).toBe("coin-video");
  });

  it("leaves cached pages and empty forms alone", () => {
    expect(ruleFor("/", params())).toBeNull();
    expect(ruleFor("/briefing", params())).toBeNull();
    expect(ruleFor("/briefing", params("mode=coin"))).toBeNull();
    expect(ruleFor("/wallet", params())).toBeNull();
    expect(ruleFor("/methodology", params())).toBeNull();
  });
});

describe("clientId", () => {
  it("uses the first forwarded address, then the real IP header", () => {
    expect(clientId(new Headers({ "x-forwarded-for": "203.0.113.7, 10.0.0.1" }))).toBe("203.0.113.7");
    expect(clientId(new Headers({ "x-real-ip": "198.51.100.2" }))).toBe("198.51.100.2");
    expect(clientId(new Headers())).toBe("anonymous");
  });
});

describe("windowStart", () => {
  it("groups requests into fixed windows", () => {
    expect(windowStart(125_000, 60_000)).toBe(120_000);
    expect(windowStart(119_999, 60_000)).toBe(60_000);
  });
});
