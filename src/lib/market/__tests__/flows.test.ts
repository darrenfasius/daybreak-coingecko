import { describe, expect, it } from "vitest";
import { assignMembers, attentionShares, computeFlows, detectGlitch, downsample, type BucketInput } from "../flows";
import type { Series } from "../series";

const H = 3_600_000;
const T0 = Date.UTC(2026, 10, 1);
const HOURS = 31 * 24;

function series(f: (hour: number) => number): Series {
  return Array.from({ length: HOURS + 1 }, (_, i) => [T0 + i * H, f(i)] as [number, number]);
}
const ref = series(() => 1);
const member = (id: string, s: Series, volume24h = 1e9) => ({ id, symbol: id.toUpperCase(), name: id, image: null, volume24h, marketCaps: s });

describe("assignMembers", () => {
  it("puts each coin in exactly one bucket, in priority order, skipping excluded coins", () => {
    const defs = [
      { id: "stable", label: "S", category: "x", size: 2 },
      { id: "btc", label: "B", ids: ["bitcoin"] },
      { id: "l1", label: "L1", category: "y", size: 3 },
    ];
    const cands = new Map([
      ["stable", [{ id: "tether" }, { id: "usd-coin" }, { id: "dai" }]],
      ["l1", [{ id: "bitcoin" }, { id: "wbtc" }, { id: "solana" }, { id: "tether" }, { id: "cardano" }, { id: "tron" }]],
    ]);
    const out = assignMembers(defs, cands, new Set(["wbtc"]));
    expect(out.get("stable")).toEqual(["tether", "usd-coin"]);
    expect(out.get("btc")).toEqual(["bitcoin"]);
    expect(out.get("l1")).toEqual(["solana", "cardano", "tron"]);
  });
});

describe("detectGlitch", () => {
  it("flags a large cap that doubles within an hour", () => {
    const s = series((i) => (i === 100 ? 4e9 : 1e9));
    expect(detectGlitch(s)).toMatch(/data glitch/);
  });
  it("accepts normal volatility, and ignores tiny caps", () => {
    expect(detectGlitch(series((i) => 1e9 * (1 + 0.02 * Math.sin(i))))).toBeNull();
    expect(detectGlitch(series((i) => (i === 100 ? 4e6 : 1e6)))).toBeNull();
  });
});

describe("computeFlows", () => {
  const inputs: BucketInput[] = [
    // Stablecoins grow 1% over the month (money minted).
    { def: { id: "stable", label: "Stablecoins" }, members: [member("usdt", series((i) => 100e9 * (1 + (0.01 * i) / HOURS)), 50e9)] },
    // Bitcoin falls 10% over the month, steadily.
    { def: { id: "btc", label: "Bitcoin" }, members: [member("bitcoin", series((i) => 1000e9 * (1 - (0.1 * i) / HOURS)), 40e9)] },
    // A bucket with one glitched member and one good member.
    {
      def: { id: "rwa", label: "RWA" },
      members: [member("good", series(() => 10e9), 1e9), member("glitch", series((i) => (i > HOURS - 5 ? 50e9 : 5e9)), 9e9)],
    },
  ];
  const r = computeFlows(inputs, ref);
  const get = (id: string) => r.buckets.find((b) => b.id === id)!;

  it("reports value change per period from each bucket's own history", () => {
    // 1M = 30 days = 720 hours back from the last point (hour 744).
    const btcAt = (i: number) => 1000e9 * (1 - (0.1 * i) / HOURS);
    const from = btcAt(HOURS - 720);
    const to = btcAt(HOURS);
    expect(get("btc").change["1M"]!.abs).toBeCloseTo(to - from, -3);
    expect(get("btc").change["1M"]!.pct).toBeCloseTo(((to - from) / from) * 100, 9);
    const stableAt = (i: number) => 100e9 * (1 + (0.01 * i) / HOURS);
    expect(get("stable").change["1M"]!.abs).toBeCloseTo(stableAt(HOURS) - stableAt(HOURS - 720), -3);
    expect(get("btc").change["1D"]!.abs).toBeLessThan(0);
  });

  it("reports each member's own cap, volume and change for the heatmap", () => {
    const m = get("btc").members[0];
    expect(m.marketCap).toBeCloseTo(1000e9 * 0.9, -3);
    expect(m.volume24h).toBe(40e9);
    expect(m.change["1M"]).toBeCloseTo(get("btc").change["1M"]!.pct, 9);
  });

  it("drops glitched members and says why", () => {
    const rwa = get("rwa");
    expect(rwa.members.map((m) => m.id)).toEqual(["good"]);
    expect(rwa.excluded[0]).toMatchObject({ id: "glitch" });
    expect(rwa.marketCap).toBeCloseTo(10e9, -6);
    expect(rwa.volume24h).toBe(1e9);
  });

  it("shares sum to 1 and move with relative performance", () => {
    const shares = r.buckets.reduce((a, b) => a + b.share.now, 0);
    expect(shares).toBeCloseTo(1, 9);
    expect(get("stable").share.now).toBeGreaterThan(get("stable").share["1M"]!);
    expect(get("btc").share.now).toBeLessThan(get("btc").share["1M"]!);
  });

  it("volume share uses only kept members", () => {
    expect(get("stable").volumeShare! + get("btc").volumeShare! + get("rwa").volumeShare!).toBeCloseTo(1, 9);
    expect(get("rwa").volumeShare).toBeCloseTo(1 / 91, 6);
  });

  it("leaves stablecoins out of the attention share when asked", () => {
    const withFlag = computeFlows(
      inputs.map((x) => (x.def.id === "stable" ? { ...x, def: { ...x.def, excludeFromVolumeShare: true } } : x)),
      ref,
    );
    const b = (id: string) => withFlag.buckets.find((x) => x.id === id)!;
    expect(b("stable").volumeShare).toBeNull();
    expect(b("btc").volumeShare! + b("rwa").volumeShare!).toBeCloseTo(1, 9);
  });

  it("downsamples to 4-hour points for charts", () => {
    expect(get("btc").series.length).toBeLessThanOrEqual(HOURS / 4 + 2);
  });
});

describe("downsample", () => {
  it("keeps the first point, then the last point in each step", () => {
    const s: Series = [
      [0, 1],
      [H, 2],
      [2 * H, 2.5],
      [4 * H, 3],
      [5 * H, 4],
    ];
    expect(downsample(s, 4 * H)).toEqual([
      [0, 1],
      [2 * H, 2.5],
      [5 * H, 4],
    ]);
  });

  it("always keeps the first and final points", () => {
    const s: Series = Array.from({ length: 50 }, (_, i) => [i * 0.7 * H, i] as [number, number]);
    const d = downsample(s, 4 * H);
    expect(d[0]).toEqual(s[0]);
    expect(d[d.length - 1]).toEqual(s[s.length - 1]);
  });
});

describe("attentionShares", () => {
  // Volume history: A steady at 60, B grows from 20 to 40 over the month, C (stable) huge.
  const vol = (f: (i: number) => number) => series(f);
  const inputs: BucketInput[] = [
    { def: { id: "a", label: "A" }, members: [{ ...member("a1", series(() => 1e9)), volumes: vol(() => 60) }] },
    { def: { id: "b", label: "B" }, members: [{ ...member("b1", series(() => 1e9)), volumes: vol((i) => 20 + (20 * i) / HOURS) }] },
    { def: { id: "c", label: "C", excludeFromVolumeShare: true }, members: [{ ...member("c1", series(() => 1e9)), volumes: vol(() => 1000) }] },
  ];
  const r = computeFlows(inputs, ref);

  it("re-normalises over the chosen buckets and ignores excluded ones", () => {
    const all = attentionShares(r.buckets, () => true, "1M");
    expect(all.map((x) => x.id)).toEqual(["a", "b"]);
    expect(all[0].share + all[1].share).toBeCloseTo(1, 9);
    expect(all.find((x) => x.id === "a")!.share).toBeCloseTo(60 / 100, 9);
    const onlyB = attentionShares(r.buckets, (id) => id === "b", "1D");
    expect(onlyB).toHaveLength(1);
    expect(onlyB[0].share).toBe(1);
    expect(onlyB[0].deltaPts).toBeCloseTo(0, 9);
  });

  it("reports the change in share over the period in points", () => {
    const m = attentionShares(r.buckets, () => true, "1M");
    const bThen = 20 + (20 * (HOURS - 720)) / HOURS;
    const expectedThen = bThen / (bThen + 60);
    const b = m.find((x) => x.id === "b")!;
    expect(b.shareThen).toBeCloseTo(expectedThen, 9);
    expect(b.deltaPts).toBeCloseTo((0.4 - expectedThen) * 100, 9);
    expect(b.deltaPts!).toBeGreaterThan(0);
    expect(m.find((x) => x.id === "a")!.deltaPts!).toBeLessThan(0);
  });
});
