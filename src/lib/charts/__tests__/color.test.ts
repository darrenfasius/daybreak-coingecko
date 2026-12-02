import { describe, expect, it } from "vitest";
import { heatColor } from "../color";

const rgb = (s: string) => s.match(/\d+/g)!.map(Number);

describe("heatColor", () => {
  it("is neutral at zero and for missing data", () => {
    expect(heatColor(0, 10)).toBe(heatColor(undefined, 10));
    expect(heatColor(NaN, 10)).toBe(heatColor(undefined, 10));
  });
  it("goes green for gains and red for losses", () => {
    const [ur, ug] = rgb(heatColor(10, 10));
    const [dr, dg] = rgb(heatColor(-10, 10));
    expect(ug).toBeGreaterThan(ur);
    expect(dr).toBeGreaterThan(dg);
  });
  it("deepens with size and saturates at the cap", () => {
    const g = (p: number) => rgb(heatColor(p, 10))[1];
    expect(g(2)).toBeLessThan(g(6));
    expect(heatColor(10, 10)).toBe(heatColor(50, 10));
  });
});
