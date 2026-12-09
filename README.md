# Daybreak

**The crypto market, explained every morning.** Daybreak turns CoinGecko data into one clear page about what the market did and why, a page for any coin, a wallet lookup, and a short motion video you can post.

Built for the CoinGecko × Superteam **Long Tail** hackathon, Analytics, Data & Media track.

- **Live demo:** [daybreak-coingecko.vercel.app](https://daybreak-coingecko.vercel.app)
- **Demo video:** [watch on YouTube](https://www.youtube.com/watch?v=zR7t8-xVEsw)
- **Post on X:** [read the post](https://x.com/darren_fasius/status/2130624079791305135)
- **Methodology:** every number explained at [/methodology](https://daybreak-coingecko.vercel.app/methodology)
- **Terms of Service:** at [/terms](https://daybreak-coingecko.vercel.app/terms)

**How it fits the Analytics, Data & Media track:**

- **Made to share:** every chart, table and section exports as a PNG that carries its own context and the CoinGecko attribution ([Share anything](#share-anything)).
- **Daily market recap video:** built from the day's data, including CoinGecko's AI insight and news, exported as an MP4 for X, Shorts or Reels.
- **Original insight, not a dashboard copy:** what's unusual today, a narrative rotation heatmap with attention share, a company treasury tracker, and plain-language briefs written from the numbers by fixed, public rules.
- **Real Solana use:** safety checks on new and trending Solana tokens and on every Solana coin, whale watch on Solana DEXs, and Solana wallet lookups.

![Today](docs/screenshots/today.png)

## What it does

**Today** reads the whole market in plain words: a written brief generated from the numbers, what's unusual today (moves that stand out against their own last month, like a narrative rallying while Bitcoin falls), total market value, Bitcoin, Fear & Greed, futures bets and which way traders lean, a narrative heatmap and attention share for the main narratives or the top 20, where value moved, whether stablecoin supply is growing or shrinking, top movers, whale watch (big DEX trades on Solana), new and trending Solana tokens screened for warning signs, new listings, trending searches, Bitcoin against up to three stocks, indexes or commodities, company treasuries, CoinGecko AI insights and news. Every section, chart and table can be shared as an image (see [Share anything](#share-anything)).

**Coin pages** (search any coin with ⌘K, or click any coin's icon or name anywhere in the app) explain one coin: price, a safety check for Solana tokens, holder trend, who owns the supply, how it moved next to Bitcoin, futures bets, big on-chain trades, the most profitable traders, liquidity, locked supply, AI insights and news.

**Briefing** turns today's market, or any single coin, into a short motion video with a calm music bed, in 16:9, 9:16 or 1:1, rendered to MP4 in your browser. The market video is a daily recap: you pick from 14 topics, from Fear & Greed, money flows, narratives, movers and whale watch to CoinGecko's AI insight with the day's news headlines, and it opens with what's unusual today when anything stands out. A coin video covers its price, holders, who owns it, smart money, how it did against Bitcoin, futures bets, its AI insight and latest news.

**Wallet** looks up any Solana or EVM address: holdings, today's change from price moves, holder trends, profit and loss, and tokens that can't be sold (honeypots, copycats, empty pools) kept out of the total with the reason shown. It also says what kind of address it is: a token contract pasted by mistake (with a link to the token's page), an exchange, pool or locked wallet when CoinGecko labels it, or a bot-like trader with 50,000 or more DEX trades.

![Video briefing](docs/screenshots/briefing.png)

More screenshots are in [`docs/screenshots`](docs/screenshots): [a coin page](docs/screenshots/coin.png), [a wallet](docs/screenshots/wallet.png), [an exchange wallet, recognised](docs/screenshots/wallet-exchange.png), [what's unusual today](docs/screenshots/unusual.png), [the narrative heatmap](docs/screenshots/mindshare.png) and [the Methodology page](docs/screenshots/methodology.png).

## Share anything

Every section on Today, coin pages and wallet lookups, and every chart or table inside one, has two buttons: **Copy as image** and **Download as image**. Copy puts a PNG on your clipboard, ready to paste into X, Telegram or Discord. Download saves it as a file. If the browser blocks clipboard access, the image is downloaded instead.

The image is built to make sense on its own once it leaves the app. It keeps the section name, what the chart shows, the period, any legend, the date, the Daybreak logo and "Powered by CoinGecko API". That includes the New on Solana screen, with each token's warning signs, and a coin's safety check. Buttons never appear in the image: switches such as the period or the narrative list are replaced by a plain label of what was chosen, and each section is captured at its own height.

For video, Briefing exports today's market or any coin as an MP4 in 16:9, 9:16 or 1:1, rendered in the browser with nothing uploaded.

This image is a real export from the app, unedited: the New on Solana section, downloaded with one click. A single chart exports the same way ([example](docs/screenshots/share-chart.png)).

![New on Solana section, exported as an image](docs/screenshots/share-section.png)

## How CoinGecko API is used

CoinGecko is the only data source. Daybreak calls 29 endpoints of the Pro API, including the on-chain (GeckoTerminal) endpoints:

| Feature | Endpoints |
| --- | --- |
| Market overview and brief | `/global`, `/global/market_cap_chart` |
| Fear & Greed | `/global/fear_and_greed_chart` |
| Futures bets and funding | `/derivatives/underlyings` |
| Money flows, mindshare, heatmap, what's unusual today | `/coins/markets?category={category}`, `/coins/{id}/market_chart`, `/global/fear_and_greed_chart` |
| Top movers | `/coins/top_gainers_losers`, `/coins/{id}/market_chart` |
| New listings, trending | `/coins/list/new`, `/search/trending` |
| Crypto vs stocks and commodities | `/rwas/{id}/market_chart`, `/coins/{id}/market_chart` |
| Company treasuries | `/companies/public_treasury/{coin}`, `/entities/list`, `/public_treasury/{entity}/transaction_history` |
| AI insights and news | `/insights`, `/news` |
| Coin search | `/search`, `/search/trending`, `/coins/markets` |
| Coin pages | `/coins/{id}`, `/coins/{id}/supply_breakdown`, `/onchain/networks/{network}/tokens/{address}/holders_chart`, `/top_holders`, `/trades`, `/top_traders`, `/pools`, `/info` |
| Whale watch | `/coins/markets`, `/coins/{id}`, `/onchain/networks/solana/tokens/multi/{addresses}`, `/onchain/networks/solana/tokens/{address}/trades` |
| New on Solana, screened | `/onchain/pools/megafilter`, `/onchain/networks/solana/trending_pools`, `/onchain/networks/solana/tokens/{address}/info`, `/coins/markets` |
| Wallet lookup | `/onchain/wallets/{address}/balances`, `/onchain/wallets/{address}/pnl`, `/onchain/networks/{network}/tokens/{address}/info`, `/onchain/networks/{network}/tokens/{address}/top_holders`, `/coins/markets` |

How the data is handled:

- **Validated.** Every response is parsed with a zod schema, and those schemas are tested against recorded real responses (`pnpm fixtures`), so a change in CoinGecko's shape fails a test instead of showing wrong numbers.
- **Derived, not invented.** Plain-language sentences, leverage readings, flows, what's unusual today, whale summaries and wallet checks are pure functions of the fetched numbers, each covered by unit tests. When a source fails, the section says the data is unavailable.
- **Guarded against bad history.** A coin whose chart has a sudden jump that looks like a data error, has stopped updating, or is too new for a 30 day comparison is left out of the sector totals, so one bad series cannot shift every number.
- **Efficient.** A rate-limited client (400 requests a minute, retries on 429 and 5xx, in-flight deduplication) and a database cache with a time-to-live per endpoint. The heaviest views (money flows, both narrative lists, the TradFi comparison, whale watch and New on Solana) are recalculated by a scheduled job set to run every 15 minutes, so visitors read a stored result. The same job deletes expired cache entries so the database stays small.
- **Attributed,** following CoinGecko's attribution guide. Every page footer says "Data powered by CoinGecko API". Every data section links its source: "Source: CoinGecko", plus "On-chain data: GeckoTerminal" where it shows on-chain data. Every shared image and video frame carries "Powered by CoinGecko API".

The [Methodology page](https://daybreak-coingecko.vercel.app/methodology) lists, per section, the endpoints it calls, how each number is calculated with the exact thresholds, and what it leaves out.

## How Solana is used

Daybreak reads Solana on-chain data through CoinGecko's on-chain API:

- **Wallet lookup.** Paste a Solana address to see its SPL token holdings, profit and loss per token, and the 7-day holder trend of its largest tokens. Addresses are validated as base58 public keys that decode to 32 bytes. A token mint pasted by mistake is recognised and linked to its coin page, and addresses CoinGecko labels among a token's top holders (exchange, pool, locked) or that trade at machine scale are called out.
- **Unsellable token detection.** Solana wallets collect airdropped spam. Unlisted tokens are hidden from the total when CoinGecko flags a honeypot, when the token copies the ticker of a top 250 coin, when its pools hold less than twice the stake, or when its issuer still holds the **freeze authority** over transfers.
- **Whale watch.** Swaps over $10,000 on Solana's decentralized exchanges over 24 hours, for the 8 Solana-native tokens with the most on-chain trading, and which side won.
- **New on Solana, screened.** The busiest tokens launched in the last 24 hours and the trending ones, each labelled passed, caution or red flags with the reasons: mint or freeze authority still held, a copied ticker, a creator holding most of the supply, a handful of holders behind millions in volume, or liquidity too large to be real.
- **Safety check on Solana coin pages.** The same checks for any listed Solana token, using the holder and liquidity numbers shown on the page.
- **Coin pages for Solana tokens.** Holder counts, top holders with CoinGecko's exchange and pool labels, on-chain trades, most profitable traders and liquidity pools on Solana.

![Tokens that can't be sold, hidden from a Solana wallet's total](docs/screenshots/wallet-hidden.png)

More Solana screenshots: [New on Solana on the Today page](docs/screenshots/solana-new.png) and [the safety check on a coin page](docs/screenshots/coin-safety.png).

Daybreak is read-only: it never asks for keys or signatures.

## Run it locally

Requirements: Node 20 or newer, pnpm, and a CoinGecko API key. Daybreak is built for a paid plan (Analyst or above); with a Demo key, sections that need paid endpoints show as unavailable.

```bash
git clone https://github.com/darrenfasius/daybreak-coingecko.git
cd daybreak-coingecko
pnpm install
cp .env.example .env.local
```

Put your key in `.env.local` as `COINGECKO_API_KEY`, then:

```bash
pnpm dev
```

Open http://localhost:3000. The local database is created automatically at `data/daybreak.db`.

| Command | What it does |
| --- | --- |
| `pnpm dev` | Development server |
| `pnpm build`, `pnpm start` | Production build and server |
| `pnpm test` | Unit and schema tests (Vitest) |
| `pnpm lint` | ESLint |
| `pnpm refresh` | Refreshes the cached heavy views (what the scheduled job runs) |
| `pnpm fixtures` | Re-records the CoinGecko responses the schema tests use |
| `pnpm audio` | Regenerates the synthesized music and sound effects in `public/audio` |
| `pnpm check:market`, `check:coin`, `check:wallet`, `check:whales`, `check:stablecoins`, `check:unusual`, `check:solana` | Live checks of each loader against the real API |

## Deploy

1. Create a database on [Turso](https://turso.tech) (any libSQL URL works).
2. Deploy to Vercel and set `COINGECKO_API_KEY`, `COINGECKO_PLAN`, `DATABASE_URL`, `DATABASE_AUTH_TOKEN` and `CRON_SECRET`.
3. In the GitHub repository, add the variable `DAYBREAK_URL` (the deployed URL) and the secret `CRON_SECRET`. The `refresh` workflow then calls `/api/refresh` on a 15 minute schedule. GitHub runs scheduled workflows when it has capacity, so runs can come late; any cron service that sends the same request works too.

## Project layout

```
src/app/                 Pages (Today, coin, briefing, wallet, methodology, terms) and API routes
src/components/          UI, grouped by page
src/lib/coingecko/       API client, endpoint fetchers and zod schemas
src/lib/market/          Pure calculations (flows, unusual, stablecoins, leverage, sentiment, coin, wallet, activity)
src/lib/market/data/     Server loaders that fetch and combine data for each page
src/video/               Remotion compositions, scenes and soundtrack
scripts/                 Fixtures, live checks, cache refresh and audio synthesis
```

## Notes

- Videos are rendered in the browser with [Remotion](https://www.remotion.dev) under its free license for individuals. Remotion's web renderer reports usage to Remotion, including the page's origin.
- The music and sound effects are synthesized by `scripts/make-audio.mts`; no third-party audio is used.

Data powered by [CoinGecko API](https://www.coingecko.com/en/api).
