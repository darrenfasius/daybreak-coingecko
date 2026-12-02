# Daybreak

**The crypto market, explained every morning.** Daybreak turns CoinGecko market data into one clear,
visual page: what the market did, why, where money moved, and how it compares with stocks and gold.
Next up: your wallet, and a short daily video briefing built from the topics you follow.

> Entry for the CoinGecko × Superteam **Long Tail hackathon**, Analytics, Data & Media track.
> Built from scratch from 1 Dec 2026. Status and roadmap: [docs/PLAN.md](docs/PLAN.md).

## What's on the Today page

| Section | What it tells you |
| --- | --- |
| Market brief | A few plain sentences summarising the day, generated from the numbers below |
| Total market | Total crypto market cap, volume, BTC and ETH dominance, vs yesterday / last week / last month |
| Bitcoin | Price, chart and where it sits in its 24h / 7d / 30d range |
| Fear & Greed | Today's reading vs yesterday, last week and last month, plus 30-day history |
| Leverage | Futures open interest and funding, read in plain words (e.g. "leveraged longs are closing") |
| Money flows | Which parts of the market gained or lost value, share shifts, stablecoins minted or redeemed |
| Mindshare | Share of trading volume by sector, and what people search for on CoinGecko |
| Crypto vs TradFi | BTC, ETH, SOL against gold, silver, S&P 500, Nasdaq 100 and Nvidia on one scale |
| Movers & new listings | Biggest gains and drops (1D/1W/1M), newest coins with real volume |
| AI insights & news | CoinGecko's AI notes on what's moving coins, and the latest headlines |
| Treasuries | The biggest public crypto holders and their value vs purchase cost |

## Setup

Requires Node 20+ and pnpm.

```bash
pnpm install
cp .env.example .env.local      # then add your CoinGecko API key
pnpm test                       # unit tests for all market math, plus schema tests on recorded responses
pnpm check:market               # live check of every Today section against the API
pnpm dev                        # http://localhost:3000
```

The local database is a SQLite file (`data/daybreak.db`) via libSQL, used for the API cache and
precomputed views. For deployment set `DATABASE_URL` / `DATABASE_AUTH_TOKEN` to a [Turso](https://turso.tech) database.

**Scheduled refresh.** `GET /api/ingest` with `Authorization: Bearer $CRON_SECRET` keeps the heavier
views (money flows, TradFi comparison) warm. [.github/workflows/ingest.yml](.github/workflows/ingest.yml)
calls it every 15 minutes once you set the repository variable `DAYBREAK_URL` and secret `CRON_SECRET`.

## How CoinGecko API is used

CoinGecko is Daybreak's only market data source. All calls are server-side (the key never reaches the
browser), cached in the database with per-endpoint TTLs, rate-limited to 400 requests/minute and retried
with backoff. Every response is validated with a zod schema; `pnpm test` checks those schemas against
recorded real responses (`pnpm fixtures` refreshes them).

| Feature | Endpoints |
| --- | --- |
| Total market, dominance | `/global`, `/global/market_cap_chart` |
| Sentiment | `/global/fear_and_greed_chart` |
| Prices and history | `/coins/markets`, `/coins/{id}/market_chart` |
| Leverage | `/derivatives/underlyings` |
| Money flows | `/coins/markets?category=…` per sector, `/coins/{id}/market_chart` per member coin |
| Mindshare | `/search/trending`, sector trading volumes |
| Movers, new coins | `/coins/top_gainers_losers`, `/coins/list/new` |
| AI insights, news | `/insights`, `/news` |
| Stocks and commodities | `/rwas/markets`, `/rwas/{id}/market_chart` (tokenized prices) |
| Treasuries | `/companies/public_treasury/{coin}` |
| Solana on-chain (wallet, movers) | `/onchain/wallets/{address}/balances`, `/onchain/networks/solana/…` |

Attribution ("Data powered by CoinGecko API" / "Source: CoinGecko") appears on every page and next to
every data block, following the [CoinGecko attribution guide](https://brand.coingecko.com/resources/attribution-guide).

## How Solana is used

- SOL is tracked across the page (ticker, crypto vs TradFi, treasuries holding SOL).
- In progress: connect a Solana wallet (or paste an address) to see your holdings, profit/loss and
  holder trends from CoinGecko's on-chain wallet endpoints, and sign in with it to save your daily briefing topics.
- The Solana on-chain scoring engine in `src/lib/score` (unusual movers, standout new pools, sector rotation)
  is documented in [docs/SCORING.md](docs/SCORING.md).

## Project layout

```
src/lib/coingecko/     API client (cache, rate limit, retry) and typed endpoints
src/lib/market/        market math: series comparisons, money flows, leverage, sentiment, digest (+ tests)
src/lib/market/data/   server loaders, one per Today section
src/lib/charts/        pure chart geometry shared by the site and (soon) the videos (+ tests)
src/components/        charts, UI kit, Today section views
src/app/               Next.js app: Today page, /api/ingest, /api/events
docs/                  PLAN.md, SCORING.md
```
