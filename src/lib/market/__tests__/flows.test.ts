import { describe, expect, it } from "vitest";
import { assignMembers, attentionGaps, attentionShares, BUCKETS, computeFlows, detectGlitch, downsample, historyProblem, NARRATIVE_SETS, TOP_NARRATIVES, type BucketInput } from "../flows";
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
    { def: { id: "stable", label: "Stablecoins" }, members: [member("usdt", series((i) => 100e9 * (1 + (0.01 * i) / HOURS)), 50e9)] },
    { def: { id: "btc", label: "Bitcoin" }, members: [member("bitcoin", series((i) => 1000e9 * (1 - (0.1 * i) / HOURS)), 40e9)] },
    {
      def: { id: "rwa", label: "RWA" },
      members: [member("good", series(() => 10e9), 1e9), member("glitch", series((i) => (i > HOURS - 5 ? 50e9 : 5e9)), 9e9)],
    },
  ];
  const r = computeFlows(inputs, ref);
  const get = (id: string) => r.buckets.find((b) => b.id === id)!;

  it("reports value change per period from each bucket's own history", () => {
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

  it("names the sectors whose volume history has a gap at the comparison time", () => {
    const gappy = vol(() => 30).filter(([t]) => Math.abs(t - (ref[ref.length - 1][0] - 24 * 3_600_000)) > 3 * 3_600_000);
    const withGap = computeFlows([inputs[0], { def: { id: "d", label: "D" }, members: [{ ...member("d1", series(() => 1e9)), volumes: gappy }] }], ref);
    expect(attentionGaps(withGap.buckets, () => true, "1D")).toEqual(["D"]);
    expect(attentionShares(withGap.buckets, () => true, "1D").every((s) => s.deltaPts === undefined)).toBe(true);
    expect(attentionGaps(withGap.buckets, () => true, "1W")).toEqual([]);
    expect(attentionGaps(r.buckets, () => true, "1D")).toEqual([]);
  });
});

describe("narrative sets", () => {
  it("lists the 20 top narratives in priority order", () => {
    expect(TOP_NARRATIVES).toHaveLength(20);
    expect(TOP_NARRATIVES.map((b) => b.label)).toEqual([
      "Stablecoins",
      "Bitcoin",
      "Ethereum",
      "Quantum-Resistant",
      "Privacy",
      "Zero Knowledge",
      "Oracles",
      "Perpetuals",
      "DEXs",
      "Lending",
      "Payments",
      "AI Agents",
      "AI",
      "Prediction Markets",
      "Real-world assets",
      "Pump.fun",
      "Memes",
      "DePIN",
      "Layer 2s",
      "Other Layer 1s",
    ]);
  });

  it("gives every group a unique id and exactly one source of coins", () => {
    for (const { buckets } of Object.values(NARRATIVE_SETS)) {
      expect(new Set(buckets.map((b) => b.id)).size).toBe(buckets.length);
      for (const b of buckets) expect(Boolean(b.ids) !== Boolean(b.category)).toBe(true);
    }
    expect(NARRATIVE_SETS.main.buckets).toBe(BUCKETS);
  });

  it("keeps the toggleable groups in both sets", () => {
    for (const id of ["bitcoin", "ethereum", "layer-1"]) {
      for (const { buckets } of Object.values(NARRATIVE_SETS)) expect(buckets.some((b) => b.id === id)).toBe(true);
    }
  });

  it("puts each coin in the group where it ranks highest, breaking ties by list order", () => {
    const cands = new Map([
      ["quantum-resistant", [{ id: "bitcoin" }, { id: "zcash" }, { id: "qrl" }]],
      ["privacy", [{ id: "zcash" }, { id: "chainlink" }, { id: "monero" }, { id: "near" }]],
      ["oracles", [{ id: "chainlink" }, { id: "pyth" }]],
      ["ai", [{ id: "near" }, { id: "bittensor" }]],
      ["pump-fun", [{ id: "fartcoin" }, { id: "pnut" }]],
      ["meme", [{ id: "dogecoin" }, { id: "fartcoin" }, { id: "pnut" }]],
    ]);
    const out = assignMembers(TOP_NARRATIVES, cands, new Set());
    expect(out.get("bitcoin")).toEqual(["bitcoin"]);
    expect(out.get("quantum-resistant")).toEqual(["zcash", "qrl"]);
    expect(out.get("privacy")).toEqual(["monero"]);
    expect(out.get("oracles")).toEqual(["chainlink", "pyth"]);
    expect(out.get("ai")).toEqual(["near", "bittensor"]);
    expect(out.get("pump-fun")).toEqual(["fartcoin", "pnut"]);
    expect(out.get("meme")).toEqual(["dogecoin"]);
  });

  it("never places a coin in two groups", () => {
    const cands = new Map([
      ["perps", [{ id: "hyperliquid" }, { id: "jupiter" }]],
      ["dex", [{ id: "hyperliquid" }, { id: "uniswap" }, { id: "jupiter" }]],
    ]);
    const out = assignMembers(TOP_NARRATIVES, cands, new Set());
    const all = [...out.values()].flat();
    expect(new Set(all).size).toBe(all.length);
    expect(out.get("perps")).toEqual(["hyperliquid", "jupiter"]);
    expect(out.get("dex")).toEqual(["uniswap"]);
  });
});

describe("historyProblem", () => {
  it("accepts a full, current history", () => {
    expect(historyProblem(series(() => 1e9), ref)).toBeNull();
  });
  it("rejects a coin whose price stopped updating", () => {
    const stale = series(() => 1e9).slice(0, -20 * 24);
    expect(historyProblem(stale, ref)).toBe("no price update in the last 480h");
  });
  it("rejects a coin listed too recently for a 30-day comparison", () => {
    const recent = series(() => 1e9).slice(10 * 24);
    expect(historyProblem(recent, ref)).toBe("listed too recently for a 30-day comparison");
  });
  it("rejects an empty history", () => {
    expect(historyProblem([], ref)).toBe("no market cap history");
  });
});

describe("computeFlows with a stale member", () => {
  it("excludes it instead of dragging every value back in time", () => {
    const rising = series((i) => 1e9 + i * 1e6);
    const inputs: BucketInput[] = [
      { def: { id: "a", label: "A", category: "a" }, members: [member("alpha", rising)] },
      { def: { id: "b", label: "B", category: "b" }, members: [member("beta", rising), member("dead", rising.slice(0, -20 * 24))] },
    ];
    const r = computeFlows(inputs, ref);
    expect(r.buckets[0].marketCap).toBe(1e9 + HOURS * 1e6);
    expect(r.buckets[1].members.map((m) => m.id)).toEqual(["beta"]);
    expect(r.buckets[1].excluded).toEqual([{ id: "dead", symbol: "DEAD", reason: "no price update in the last 480h" }]);
    expect(r.buckets[1].share["1M"]).toBeDefined();
  });
});
