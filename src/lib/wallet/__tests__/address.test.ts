import { describe, expect, it } from "vitest";
import { isEvmAddress, isSolanaAddress } from "../address";

describe("wallet addresses", () => {
  it("accepts base58 Solana public keys that decode to 32 bytes", () => {
    expect(isSolanaAddress("5oNhn2ESFHgg52xiEKBt93cEEnbsoUoekcxXsWpLbHUJ")).toBe(true);
    expect(isSolanaAddress("JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN")).toBe(true);
  });

  it("rejects strings that only look like Solana keys", () => {
    expect(isSolanaAddress("0OIl")).toBe(false);
    expect(isSolanaAddress("x".repeat(40))).toBe(false);
    expect(isSolanaAddress("")).toBe(false);
  });

  it("accepts 0x-prefixed 20-byte EVM addresses only", () => {
    expect(isEvmAddress("0x9642b23ed1e01df1092b92641051881a322f5d4e")).toBe(true);
    expect(isEvmAddress("0x123")).toBe(false);
    expect(isEvmAddress("9642b23ed1e01df1092b92641051881a322f5d4e")).toBe(false);
  });
});
