# Signal

**A Solana market newsroom.** Signal watches Solana market data from the CoinGecko API,
scores what is *unusual for each asset* (against that asset's own history), explains why,
and turns each story into a short motion video you can customize and share.

> Entry for the CoinGecko × Superteam **Long Tail hackathon**, Analytics, Data & Media track.
> Built from scratch from 1 Dec 2026.

Status: **Phase 1 of 6** (data ingestion, Surprise Score, feed). See [docs/PLAN.md](docs/PLAN.md).

## What it does today

- **Movers**: Solana tokens trading far outside their own 7-day norm (volume, price, liquidity).
- **New pools**: launches that stand out from every other Solana pool launched in the last 48h.
- **Narratives**: Solana sectors (AI, DePIN, Payments, RWA, DeFi, Meme, Gaming) breaking away from SOL.
- Every event has a 0–100 **Surprise Score** and a **"Why this fired"** list, e.g.
  *"Volume 3.0x its 7-day average ($945k in 4h vs $314k typical)"*.
  The method is in [docs/SCORING.md](docs/SCORING.md).

## Setup

Requires Node 20+ and pnpm.

```bash
pnpm install
cp .env.example .env.local      # then add your CoinGecko API key
pnpm test                       # scoring unit tests (fixed sample data)
pnpm ingest                     # pull live data and score it (about 1 minute, ~400 API calls cold)
pnpm dev                        # http://localhost:3000
```

The local database is a SQLite file (`data/signal.db`) via libSQL. For deployment set
`DATABASE_URL` / `DATABASE_AUTH_TOKEN` to a [Turso](https://turso.tech) database.

**Scheduled ingestion.** `GET /api/ingest` with `Authorization: Bearer $CRON_SECRET`.
[.github/workflows/ingest.yml](.github/workflows/ingest.yml) calls it every 15 minutes once you set the
repository variable `SIGNAL_URL` and secret `CRON_SECRET`.

## How CoinGecko API is used

CoinGecko is Signal's only market data source. All API calls are server-side; the key never reaches the browser.
Responses are cached in the database with per-endpoint TTLs, requests are rate-limited client-side (400/min)
and retried with backoff on 429/5xx.

| What | Endpoint |
| --- | --- |
| Mover candidates | `/onchain/pools/megafilter` (Solana, by 24h volume and 6h trending, ≥ $50k liquidity, ≥ 72h old), `/onchain/networks/solana/trending_pools` |
| Token liquidity and price | `/onchain/networks/solana/tokens/multi/{addresses}` |
| Each token's 7-day baseline | `/onchain/networks/solana/tokens/{address}/ohlcv/hour` |
| New-pool cohort | `/onchain/pools/megafilter` sorted by `pool_created_at_desc`, last 48h |
| Holder growth for new tokens | `/onchain/networks/solana/tokens/{address}/holders_chart` |
| Sector members | `/coins/megafilter?asset_platform_id=solana&category=…`, `/coins/{id}` (primary chain) |
| Sector history and SOL | `/coins/{id}/market_chart?days=30&interval=daily` |
| Wallet holdings (Phase 4) | `/onchain/wallets/{address}/balances?networks=solana` |

Attribution ("Data powered by CoinGecko API") is shown on every page and every card, following the
[CoinGecko attribution guide](https://brand.coingecko.com/resources/attribution-guide).

## How Solana is used

- Everything Signal reports is Solana on-chain market data: DEX pools, token OHLCV, liquidity and holders on the `solana` network.
- Sector narratives are restricted to tokens whose primary chain is Solana.
- Coming in Phase 4: connect a Solana wallet to auto-follow the tokens you hold. Phase 6: share any video as a Solana Action / Blink.

## Project layout

```
src/lib/coingecko/   API client (cache, rate limit, retry) and typed endpoints
src/lib/score/       Surprise Score: movers, new pools, narratives (+ tests)
src/lib/ingest/      jobs that fetch, score and store events
src/app/             Next.js app: feed, /api/ingest, /api/events
docs/                SCORING.md, PLAN.md
```
