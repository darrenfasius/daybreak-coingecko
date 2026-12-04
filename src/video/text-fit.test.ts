import { describe, expect, it } from "vitest";
import { estimateLines } from "./text-fit";

const style = { fontFamily: "sans-serif", fontSize: 50 };

describe("estimateLines", () => {
  it("returns 0 for empty text or no width", () => {
    expect(estimateLines("", style, 800)).toBe(0);
    expect(estimateLines("   ", style, 800)).toBe(0);
    expect(estimateLines("Bitcoin", style, 0)).toBe(0);
  });

  it("returns one line for short text", () => {
    expect(estimateLines("Bitcoin", style, 800)).toBe(1);
  });

  it("wraps longer text across lines in proportion to width", () => {
    const text = "Crypto is down 4.4% today as Bitcoin leads the market lower";
    expect(estimateLines(text, style, 800)).toBe(2);
    expect(estimateLines(text, style, 400)).toBe(4);
  });
});
