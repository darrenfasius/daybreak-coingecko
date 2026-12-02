import { describe, expect, it } from "vitest";
import { mad, median, percentileRank, probit, robustZ, surpriseToScore } from "../stats";

describe("stats", () => {
  it("median handles odd and even lengths", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
    expect(median([])).toBeNaN();
  });

  it("mad is the median absolute deviation", () => {
    expect(mad([1, 1, 2, 2, 4, 6, 9])).toBe(1);
  });

  it("robustZ ignores a single outlier in the baseline", () => {
    const base = [10, 11, 9, 10, 12, 8, 10, 1000];
    // median 10, MAD 1 → spread 1.4826
    expect(robustZ(13, base)).toBeCloseTo(3 / 1.4826, 4);
  });

  it("robustZ stays finite when the baseline is flat", () => {
    const z = robustZ(5, [0, 0, 0, 0, 0, 0]);
    expect(Number.isFinite(z)).toBe(true);
    expect(z).toBeGreaterThan(0);
  });

  it("percentileRank counts ties as half", () => {
    expect(percentileRank(3, [1, 2, 3, 4])).toBeCloseTo(0.625);
  });

  it("probit inverts the normal CDF", () => {
    expect(probit(0.5)).toBeCloseTo(0, 8);
    expect(probit(0.975)).toBeCloseTo(1.959964, 5);
    expect(probit(0.01)).toBeCloseTo(-2.326348, 5);
  });

  it("surpriseToScore is monotonic and bounded", () => {
    expect(surpriseToScore(0)).toBe(0);
    expect(surpriseToScore(3)).toBe(63);
    expect(surpriseToScore(6)).toBe(86);
    expect(surpriseToScore(100)).toBe(100);
  });
});
