"use client";

import { PERIODS, type Period } from "@/lib/market/series";

const LABEL: Record<Period, string> = { "1D": "1D", "1W": "1W", "1M": "1M" };
const TITLE: Record<Period, string> = { "1D": "Compare with yesterday", "1W": "Compare with last week", "1M": "Compare with last month" };

/** 1D / 1W / 1M toggle. Periods without data are disabled rather than hidden. */
export function PeriodSwitch({
  value,
  onChange,
  available = PERIODS,
}: {
  value: Period;
  onChange: (p: Period) => void;
  available?: readonly Period[];
}) {
  return (
    <div className="segmented" role="group" aria-label="Compare period">
      {PERIODS.map((p) => (
        <button
          key={p}
          type="button"
          title={TITLE[p]}
          aria-pressed={value === p}
          disabled={!available.includes(p)}
          onClick={() => onChange(p)}
          className="disabled:cursor-not-allowed disabled:opacity-40"
        >
          {LABEL[p]}
        </button>
      ))}
    </div>
  );
}
