# The Surprise Score

Daybreak ranks Solana market events by **how surprising they are for that asset**, not by raw size.
A $200k hour is noise for BONK and a once-a-month event for a small token. Every score
comes with the sentences that explain it ("Why this fired"), and every number in those
sentences comes straight from CoinGecko API responses.

Code: [`src/lib/score/`](../src/lib/score). Tests with fixed sample data: [`src/lib/score/__tests__/`](../src/lib/score/__tests__) (`pnpm test`).

## Building block: robust z-score

```
robustZ(x, baseline) = (x - median(baseline)) / max(1.4826 * MAD(baseline), noiseFloor)
```

- **Median and MAD** instead of mean and standard deviation, so one past spike in the baseline
  doesn't hide the next one. 1.4826 × MAD estimates σ for normal data.
- **Noise floor.** A very calm baseline can make a trivial move look like 14σ. Each signal has a
  minimum spread, set at the size of ordinary market noise: a move smaller than that can't be a big
  event. (We found this with live data: a copycat token's volume 1.1× its average scored as 13.9σ before the floor.)
- Fallbacks when MAD is 0: mean absolute deviation, then 10% of |median|.

Scores map to 0–100 with `score = 100 · (1 − e^(−S/3))`:
S = 1σ → 28, 2σ → 49, 3σ → 63, 4σ → 74, 6σ → 86.

## 1. Movers (existing tokens)

Data: token-level hourly OHLCV across all the token's pools (`/onchain/networks/solana/tokens/{address}/ohlcv/hour`, `include_empty_intervals=true`), plus total liquidity across pools (`/tokens/multi`).

1. Drop the in-progress hour. Split the last 7 days into 4-hour blocks.
   The latest block is "now"; the earlier blocks are the token's own baseline.
2. Three signals, each scored against that baseline:

| Signal | Value per block | z | Noise floor |
| --- | --- | --- | --- |
| Volume | log(1 + volume) | max(0, robustZ) (only spikes count) | ln 1.5 (±50%) |
| Price | log close-to-close return | \|robustZ\| | 1% per block |
| Liquidity | log change in total liquidity | \|robustZ\| | 2% per block |

Liquidity history comes from Daybreak's own snapshots (one per ingest run), so this
component switches on once enough snapshots exist (≥ 14 blocks).

3. Combine as a weighted RMS, each z capped at 12:
   `S = sqrt((0.5·zVol² + 0.35·zPrice² + 0.15·zLiq²) / Σw)`

**Gates** (an asset that fails these gets no score):
liquidity ≥ $50k · token pool age ≥ 72h · ≥ 12 baseline blocks · ≥ $10k volume in the current block.
Stablecoins and wrapped majors are excluded as subjects.

**Reasons**, ordered by each signal's share of S:
- `Volume 6.2x its 7-day average ($1.2M in 4h vs $190k typical)`
- `Price +38.0% in 4h, a 4.1σ move for this token`
- `Liquidity -42.0% in 4h (3.3σ)`
- context: `Liquidity $480k`

## 2. New pools (no history yet)

A new pool has no baseline of its own, so **the cohort is the baseline**: every Solana pool
created in the last 48h with ≥ $20k liquidity (pool megafilter sorted by creation time),
one pool per token.

New-pool metrics are extremely heavy-tailed (a few launches do 50–75× turnover in 6h),
which made z-scores saturate in live data. So this score uses **ranks**, which can't blow up:

```
for f in {turnover = vol6h / liquidity, traders = unique traders 6h, buy share = buys / (buys + sells)}:
  p_f = percentile rank in cohort, clamped to [0.5/N, 1 − 0.5/N]
  z_f = probit(p_f)
composite = 0.4 z_turnover + 0.4 z_traders + 0.2 z_buyShare
score     = 100 × percentile rank of composite in the cohort
```

So **score 97 = stronger than 97% of the new Solana pools launched in the window**.

Gates: liquidity ≥ $20k · age 1h–48h · cohort ≥ 15 pools.

Reasons (shown when the pool is in the top quarter for that feature):
- `2,935 unique traders in 6h, top 2% of 156 new Solana pools`
- `$10.5M volume on $244k liquidity (43x turnover in 6h)`
- `71% of trades are buys, top 5% of the cohort`
- context: `Launched 2h ago with $244k liquidity`

## 3. Narratives (Solana sectors)

Sectors: AI, DePIN, Payments, RWA, DeFi, Meme, Gaming (CoinGecko categories).
Members: the top 10 tokens by market cap in the category whose **primary chain on CoinGecko is Solana**
(`/coins/megafilter?asset_platform_id=solana&category=…`, then `asset_platform_id` from `/coins/{id}`).
This keeps bridged giants (e.g. Chainlink, Aave) out of "Solana DeFi". Render is allow-listed because it
migrated to Solana. Tokens pegged near $1 for the whole window are excluded (yield-bearing stables).

The sector index is the members' summed market cap per day (`/coins/{id}/market_chart?days=30&interval=daily`).
Each day is measured **relative to SOL**, so a sector that just follows SOL is not news:

```
rel_d = ln(index_d / index_{d-1}) − ln(SOL_d / SOL_{d-1})
zDay  = robustZ(rel_today, previous days)                      noise floor 0.5%/day
zWeek = robustZ(Σ last 7 rel_d, 7-day sums ending ≥ 7 days ago) noise floor 1.5%/week
S     = sqrt(0.6·zDay² + 0.4·zWeek²)
```

Gates: sector market cap ≥ $20M · ≥ 3 members with full history · ≥ 14 baseline days.

Reasons:
- `+30.2% vs SOL over 7 days, a 8.3σ week for this sector`
- `Solana RWA tokens outperformed SOL by 0.3% today, a 0.1σ day for this sector`
- context: `9.1% of tracked Solana narrative market cap (+2.0 pts this week)`

## Thresholds

| Kind | Stored as an event | Instant alert (Phase 6) |
| --- | --- | --- |
| Mover | ≥ 50 | ≥ 80 |
| New pool | ≥ 90 (top 10% of cohort) | ≥ 98 |
| Narrative | every eligible sector, daily | ≥ 75 |
