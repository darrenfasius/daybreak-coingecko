import { formatPct, formatSignedUsd, formatUsd } from "../format";
import type { BucketResult } from "./flows";
import type { LeverageReading } from "./leverage";
import type { Period } from "./series";

/**
 * Turns the day's numbers into a few plain sentences. Used as the Today page
 * headline and as the script for the daily video. Every number comes from the inputs.
 */

export interface DigestInput {
  market?: { totalMarketCap: number; changePct: number };
  bitcoin?: { price: number; changePct: number };
  sentiment?: { value: number; label: string; weekAgo?: number; weekAgoLabel?: string };
  leverage?: { reading: LeverageReading; oiChangePct: number };
  flows?: { buckets: Pick<BucketResult, "id" | "label" | "change">[]; period: Period };
}

export interface DigestLine {
  topic: "market" | "bitcoin" | "sentiment" | "leverage" | "flows";
  text: string;
  tone: "up" | "down" | "neutral";
}

const tone = (pct: number, flat = 0.25): DigestLine["tone"] => (Math.abs(pct) < flat ? "neutral" : pct > 0 ? "up" : "down");
const verb = (pct: number) => (Math.abs(pct) < 0.25 ? "flat" : pct > 0 ? "up" : "down");

export function buildDigest(d: DigestInput): DigestLine[] {
  const lines: DigestLine[] = [];

  if (d.market) {
    const { totalMarketCap: cap, changePct: pct } = d.market;
    lines.push({
      topic: "market",
      text:
        verb(pct) === "flat"
          ? `The crypto market is flat today at ${formatUsd(cap)}.`
          : `The crypto market is ${verb(pct)} ${formatPct(Math.abs(pct), { signed: false })} today to ${formatUsd(cap)}.`,
      tone: tone(pct),
    });
  }

  if (d.bitcoin) {
    const { price, changePct: pct } = d.bitcoin;
    lines.push({
      topic: "bitcoin",
      text: `Bitcoin is ${verb(pct) === "flat" ? "steady" : `${verb(pct)} ${formatPct(Math.abs(pct), { signed: false })}`} at ${formatUsd(price, { compact: false })}.`,
      tone: tone(pct),
    });
  }

  if (d.sentiment) {
    const { value, label, weekAgo, weekAgoLabel } = d.sentiment;
    const since =
      weekAgo === undefined
        ? ""
        : weekAgoLabel === label
          ? `, the same as a week ago`
          : `, ${value > weekAgo ? "up" : "down"} from ${weekAgoLabel?.toLowerCase()} (${Math.round(weekAgo)}) a week ago`;
    lines.push({
      topic: "sentiment",
      text: `Sentiment reads ${label.toLowerCase()} at ${Math.round(value)} out of 100${since}.`,
      tone: value <= 44 ? "down" : value >= 56 ? "up" : "neutral",
    });
  }

  if (d.leverage && d.leverage.reading.state !== "quiet") {
    lines.push({
      topic: "leverage",
      text: `${d.leverage.reading.headline}: money in futures bets ${d.leverage.oiChangePct >= 0 ? "rose" : "fell"} ${formatPct(Math.abs(d.leverage.oiChangePct), { signed: false })} in 24 hours.`,
      tone: d.leverage.reading.state === "new_longs" || d.leverage.reading.state === "short_squeeze" ? "up" : "down",
    });
  }

  if (d.flows) {
    const p = d.flows.period;
    const withChange = d.flows.buckets.filter((b) => b.change[p] && b.id !== "stablecoins");
    const best = [...withChange].sort((a, b) => b.change[p]!.pct - a.change[p]!.pct)[0];
    const worst = [...withChange].sort((a, b) => a.change[p]!.pct - b.change[p]!.pct)[0];
    const stables = d.flows.buckets.find((b) => b.id === "stablecoins")?.change[p];
    const parts: string[] = [];
    if (best && worst && best.id !== worst.id) {
      parts.push(
        `${best.label} held up best (${formatPct(best.change[p]!.pct)}) and ${worst.label} did worst (${formatPct(worst.change[p]!.pct)})`,
      );
    }
    if (stables && Math.abs(stables.abs) >= 1e8) {
      parts.push(`stablecoin supply ${stables.abs > 0 ? "grew" : "shrank"} by ${formatSignedUsd(stables.abs).replace(/^[+-]/, "")}, ${stables.abs > 0 ? "fresh cash coming in" : "cash leaving crypto"}`);
    }
    if (parts.length) {
      const s = parts.join("; ");
      lines.push({ topic: "flows", text: `${s[0].toUpperCase()}${s.slice(1)}.`, tone: stables ? tone(stables.abs > 0 ? 1 : -1) : "neutral" });
    }
  }

  return lines;
}
