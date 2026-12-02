# Daybreak: build plan

Hackathon: CoinGecko × Superteam Long Tail, Analytics, Data & Media track. Deadline ~15 Dec 2026.
Judging: usefulness · CoinGecko data at work · execution (runs from README) · Solana integration · design and a 3-minute demo.
Track lens: **is the insight original and accurate, and would people share it?**

## Product

Daybreak explains the crypto market every morning:

1. **Today**: one page with the whole market, each block saying in one sentence what its numbers mean.
2. **My wallet**: paste or connect a Solana (or EVM) wallet to see holdings, profit/loss and holder trends.
3. **My briefing**: pick the topics you care about and get one short motion video of today's market, every day.

## Principles

1. Every number comes from a CoinGecko response. Nothing invented, nothing hardcoded.
2. Plain language first: say what the number means, then show it.
3. Honest limits: when CoinGecko doesn't have something (e.g. liquidations), say so and show the closest real signal.
4. Every step is verified: tests for the math, live API checks (`pnpm check:market`), browser checks on desktop and mobile.

## Phases

| # | Scope | Status |
| --- | --- | --- |
| 1 | Data layer for every Today section, typed and tested; chart primitives; Today page | done |
| 2 | Brand: Daybreak name and logo | done |
| 3 | Wallet: paste address or connect Phantom, holdings + PnL + holder trends via CoinGecko wallet endpoints; Solana sign-in to save preferences | |
| 4 | Daily briefing video: Remotion compositions sharing the site's chart geometry and motion; topic picker; in-browser preview and MP4 export | |
| 5 | Subscriptions: saved topics per wallet, a fresh video generated each day | |
| 6 | Deploy, README with screenshots, demo video, polish | |

## Known data limits

- No liquidation data in CoinGecko: shown as a forced-selling signal (open interest falling with price).
- Total-market history is daily beyond 24 hours, so 1W/1M market-cap comparisons use the nearest daily point and show its date.
- CoinGecko's per-coin AI insights endpoint isn't on this plan; the market-wide `/insights` feed is.
