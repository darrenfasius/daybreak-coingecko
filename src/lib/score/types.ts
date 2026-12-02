export type EventKind = "mover" | "new_pool" | "narrative";

/** One hourly (or other timeframe) candle. `t` is the candle open time in unix seconds. */
export interface Candle {
  t: number;
  o: number;
  h: number;
  l: number;
  c: number;
  v: number;
}

export interface Reason {
  /** Stable machine code, e.g. "volume_spike". */
  code: string;
  /** Plain-language headline for the fact, e.g. "Trading is 43x busier than usual". */
  text: string;
  /** Supporting line with the numbers or how rare it is, e.g. "The biggest 4-hour move in the past 7 days". */
  detail?: string;
  /** Contribution of this reason to the combined surprise (0..1), for ordering. */
  weight: number;
}

export interface ScoreResult<C> {
  eligible: boolean;
  /** Why an asset was excluded (liquidity floor, pool age, thin baseline...). */
  gate?: string;
  /** 0–100. */
  score: number;
  /** Combined surprise in robust-sigma units, before mapping to 0–100. */
  surprise: number;
  components: C;
  reasons: Reason[];
}
