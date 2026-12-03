import { describe, expect, it } from "vitest";
import { mapLimit } from "../concurrency";

describe("mapLimit", () => {
  it("keeps input order, settles failures and never runs more than the limit at once", async () => {
    let running = 0;
    let peak = 0;
    const results = await mapLimit([30, 10, 20, -1, 5], 2, async (ms) => {
      running++;
      peak = Math.max(peak, running);
      await new Promise((r) => setTimeout(r, Math.max(ms, 0)));
      running--;
      if (ms < 0) throw new Error("bad");
      return ms * 2;
    });
    expect(peak).toBe(2);
    expect(results.map((r) => (r.status === "fulfilled" ? r.value : "rejected"))).toEqual([60, 20, 40, "rejected", 10]);
  });

  it("handles an empty list", async () => {
    expect(await mapLimit([], 3, async () => 1)).toEqual([]);
  });
});
