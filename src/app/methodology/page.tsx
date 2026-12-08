import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { COINGECKO_API_URL } from "@/components/Attribution";

export const metadata: Metadata = {
  title: "Methodology",
  description: "Where every number on Daybreak comes from, how it is calculated and what it leaves out.",
};

interface Method {
  id: string;
  title: string;
  shows: string;
  endpoints: string[];
  how: ReactNode[];
  limits?: string[];
}

const METHODS: Method[] = [
  {
    id: "market",
    title: "Market overview",
    shows: "Total crypto market value, trading volume, Bitcoin dominance and how they changed over a day, a week and a month.",
    endpoints: ["/global", "/global/market_cap_chart", "/coins/markets"],
    how: [
      "The 24 hour change is CoinGecko's own figure from /global. The 7 and 30 day changes compare the latest total market value with the value at the same time seven or thirty days earlier on CoinGecko's market cap chart.",
      "Every load checks /global against the top 100 coins: their combined 24 hour change, weighted by market value. If the two differ by more than 1 percentage point, /global is treated as a data error. The total then comes from the latest point of CoinGecko's hourly market cap chart, as long as that point is under 3 hours old, and the page says so. The chart's own 24 hour change is used only if it passes the same 1 point check; otherwise the change since yesterday is left out rather than guessed.",
      "The headline sentences on Today are written from these numbers by fixed rules, so the same data always produces the same words.",
    ],
  },
  {
    id: "unusual",
    title: "What's unusual today",
    shows: "Moves that stand out against their own recent history: a narrative rallying while Bitcoin falls, stablecoins leaving faster than usual, a sudden rush of trading into one narrative, or a sharp swing in sentiment.",
    endpoints: ["/coins/markets?category={category}", "/coins/{id}/market_chart", "/global/fear_and_greed_chart"],
    how: [
      "Each of the Top 20 narratives, the total stablecoin supply and the Fear & Greed index is compared with its own last 30 days. The usual daily move is the median size of the daily changes in that month.",
      "A move is unusual when it is at least 3 times the usual daily move, or the biggest one-day move in the month and at least twice the usual. Narratives also need to move at least 3%, stablecoin supply at least $250M and Fear & Greed at least 10 points, so quiet markets do not trigger on tiny changes.",
      "A narrative moving the opposite way from Bitcoin is ranked higher, since that is the most surprising case; this needs Bitcoin itself to move at least 0.5%. Bitcoin's move is its live 24 hour price change, the same figure as the Bitcoin card.",
      "A rush of attention means a narrative held at least 1% of trading volume yesterday, then its share at least doubled and grew by at least 2 points, measured among narratives outside Bitcoin, Ethereum and other Layer 1s.",
      "Up to four items are shown, most surprising first. On a calm day the section says nothing is unusual rather than inventing a story.",
    ],
    limits: ["The comparison window is one month, so a move that is normal over a year can still be flagged as unusual for this month."],
  },
  {
    id: "sentiment",
    title: "Fear & Greed",
    shows: "CoinGecko's crypto Fear & Greed index, from 0 to 100, and where it stood yesterday, last week and last month.",
    endpoints: ["/global", "/global/fear_and_greed_chart"],
    how: [
      "Bands: 0 to 24 extreme fear, 25 to 44 fear, 45 to 55 neutral, 56 to 75 greed, 76 to 100 extreme greed.",
      "Comparisons use the reading recorded on the same UTC calendar date one day, seven days or thirty days earlier.",
    ],
  },
  {
    id: "leverage",
    title: "Leverage and futures bets",
    shows: "How much money sits in open futures bets on the 25 coins with the most of it, how that changed in 24 hours, and which way traders lean.",
    endpoints: ["/derivatives/underlyings"],
    how: [
      "Total money in futures bets is the sum of open interest across the 25 coins. The 24 hour change rebuilds yesterday's total from each coin's own 24 hour change. A coin CoinGecko reports without a price or open interest change is left out.",
      "Which way traders lean comes from the funding rate, averaged with each coin's open interest as its weight, over the coins that report a funding rate. Positive means traders betting on a rise pay to keep their bets open; negative means the opposite.",
      "Each coin is read from its price move and its open interest move together: both up means new bets on a rise, price down with bets down means bets on a rise are closing, and so on. Moves under 0.75% in price or 2% in open interest count as no change. A drop in open interest of 7% or more while the price falls is labelled forced selling.",
    ],
    limits: ["CoinGecko does not publish liquidation data, so Daybreak never reports liquidations as a number."],
  },
  {
    id: "mindshare",
    title: "Narrative mindshare",
    shows: "Which sectors take the largest share of the market's trading attention, and how that share moved since yesterday.",
    endpoints: ["/coins/markets?category={category}", "/coins/{id}/market_chart"],
    how: [
      "Two lists are available. Main narratives uses the same twelve groups as Money flows. Top 20 narratives covers Stablecoins, Bitcoin, Ethereum, Quantum-Resistant, Privacy, Zero Knowledge, Oracles, Perpetuals, DEXs, Lending, Payments, AI Agents, AI, Prediction Markets, Real-world assets, Pump.fun, Memes, DePIN, Layer 2s and other Layer 1s, each mapped to its CoinGecko category.",
      "Attention share is each sector's share of 24 hour trading volume. Stablecoins are left out because they sit on one side of almost every trade.",
      "Bitcoin, Ethereum and other Layer 1s can be switched off to see the smaller narratives underneath; shares are recalculated over what remains.",
      "In the heatmap, each tile is a coin, grouped by sector, sized by 24 hour volume or market value (your choice) and coloured by its 24 hour price change.",
    ],
    limits: [
      "The change in attention share needs every sector's volume at the comparison time. When CoinGecko's volume history for any sector has a gap of more than 90 minutes there, the change is left out for all sectors and the page names the sector with the gap.",
    ],
  },
  {
    id: "flows",
    title: "Money flows",
    shows: "Where value is moving between parts of the market, and whether stablecoin supply grew or shrank.",
    endpoints: ["/coins/markets?category={category}", "/coins/{id}/market_chart"],
    how: [
      "The market is split into twelve groups: Stablecoins, Bitcoin, Ethereum, other Layer 1s, Layer 2s, real-world assets, AI, DeFi, memes, exchange tokens, gaming and DePIN. Each group takes the top coins of its CoinGecko category.",
      "Every coin belongs to exactly one group, so nothing is counted twice. A coin tagged with several categories joins the one where it ranks highest by market value; ties go to the group earlier in the list. Wrapped, bridged and liquid staking copies of other coins are excluded.",
      "A coin is left out of a group when its history has a sudden jump that looks like a data error, when its price has stopped updating, or when it was listed too recently for a 30 day comparison. Otherwise one bad history would shift every group's numbers.",
      "For each group the market values of its members are added up hour by hour, then compared across a day, a week and a month. For stablecoins this change is new money minted or redeemed; for everything else it is mostly price.",
    ],
    limits: ["Market value change is not the same as money moving in or out; it mostly reflects price. The section says this in its own words."],
  },
  {
    id: "stablecoins",
    title: "Stablecoins",
    shows: "Total supply of the 10 largest stablecoins, whether it grew or shrank over a day, a week and a month, and how much each one minted or redeemed.",
    endpoints: ["/coins/markets?category=stablecoins", "/coins/{id}/market_chart"],
    how: [
      "Each stablecoin is worth about $1, so a change in its market value is dollars minted or redeemed rather than a price move. Growing supply usually means new cash arriving to buy crypto; shrinking supply means cash leaving.",
      "Supply is summed hour by hour across the 10 largest stablecoins in CoinGecko's stablecoin category, the same group used by money flows. A coin's dollar change comes from its own percentage change applied to its current supply.",
      "Changes smaller than 0.05% are called flat.",
    ],
  },
  {
    id: "movers",
    title: "Top movers",
    shows: "The biggest gains and drops over 24 hours, 7 days and 30 days among the top 1,000 coins.",
    endpoints: ["/coins/top_gainers_losers", "/coins/{id}/market_chart"],
    how: [
      "A coin must trade at least $1 million in 24 hours to be listed, so thinly traded coins with huge percentage swings do not crowd out real moves.",
      "A coin must also have prices for at least 75% of the hours in the last two days. This drops coins that only just started trading, whose first price makes their change meaningless.",
    ],
  },
  {
    id: "whales",
    title: "Whale watch",
    shows: "Large swaps on Solana's decentralized exchanges (DEXs) over the last 24 hours, for the 8 tokens with the most DEX trading, and which side won.",
    endpoints: ["/coins/markets", "/coins/{id}", "/onchain/networks/solana/tokens/multi/{addresses}", "/onchain/networks/solana/tokens/{address}/trades"],
    how: [
      "Tokens are picked from data, not a fixed list. Candidates are CoinGecko's Solana ecosystem, keeping coins whose home chain is Solana and dropping stablecoins, staked SOL and wrapped or tokenized assets by their own CoinGecko categories. They are then ranked by their 24 hour volume in Solana's on-chain pools, and the top 8 are checked.",
      "A big trade is any single swap over $10,000, the same size for every token, so tokens can be compared directly. Tokens with no swap that size are listed as quiet rather than left out.",
      "Trades CoinGecko marks as anomalous are left out. A side wins when it beats the other by more than 10%; otherwise the day is called about even.",
    ],
    limits: [
      "Only on-chain DEX trades are visible. Trades on centralized exchanges such as Binance are not published trade by trade, so they are not included.",
      "DEX aggregators split one large order across several pools, so a single big order can appear as several smaller swaps.",
      "CoinGecko returns at most 300 trades per token. When that cap is reached the window is shorter than 24 hours, and Daybreak says how many hours it covers.",
    ],
  },
  {
    id: "solana-new",
    title: "New on Solana, screened",
    shows: "The busiest new Solana tokens and the trending ones, each run through the safety checks and labelled passed, caution or red flags, with the reasons.",
    endpoints: ["/onchain/pools/megafilter", "/onchain/networks/solana/trending_pools", "/onchain/networks/solana/tokens/{address}/info", "/coins/markets"],
    how: [
      "New today takes Solana pools created in the last 24 hours with at least $10,000 of liquidity and $100,000 traded, sorted by volume. Trending takes CoinGecko's trending Solana pools over 24 hours. Each list keeps one pool per token, the first 10 tokens.",
      "Each token is checked with its CoinGecko on-chain token data. Red flags: CoinGecko flags a honeypot; someone can still create more tokens (mint authority) or freeze holders' tokens (freeze authority); the ticker copies one of the 250 largest coins on CoinGecko; the creator holds 20% or more; fewer than 100 wallets hold it; or it reports $5 million or more of liquidity with fewer than 1,000 holders, which points to an inflated pool price.",
      "Caution: the creator holds 5% or more; fewer than 1,000 wallets hold it; the 10 largest wallets hold 80% or more; liquidity is under $50,000; the GeckoTerminal trust score is under 40; or another token in the same list uses the same ticker.",
      "A token with any red flag is labelled red flags, one with only cautions is labelled caution, and the rest passed. The list is refreshed every 15 minutes.",
    ],
    limits: [
      "These checks look for common warning signs, not for every kind of scam. Passing them is not a recommendation to buy.",
      "CoinGecko reports the honeypot status of most Solana tokens as unknown, so that check only appears when it is a clear yes or no.",
      "The 10 largest wallets can include the token's own trading pool, exchanges or locked team wallets, which is why a high share is a caution rather than a red flag.",
      "Bridged tokens such as wrapped Bitcoin keep a mint authority by design, so the check says so in its reason.",
      "Tokens CoinGecko has no token data for are left out of the list, and the count is shown.",
    ],
  },
  {
    id: "tradfi",
    title: "Crypto vs stocks and commodities",
    shows: "Bitcoin, Ethereum and Solana next to gold, silver, the S&P 500, the Nasdaq 100 and Nvidia over a day, a week and a month.",
    endpoints: ["/coins/{id}/market_chart", "/rwas/{id}/market_chart"],
    how: [
      "Stocks, ETFs and commodities use CoinGecko's tokenized prices, which trade every hour of every day, so all assets share one hourly clock and weekend moves show up.",
      "Every asset is rebased to 100 at the start of the period so different prices can be compared on one chart.",
      "You can put up to three assets next to Bitcoin. The gap is the difference in percentage points between Bitcoin's change and each asset's change over the same period.",
    ],
  },
  {
    id: "listings",
    title: "New listings and trending searches",
    shows: "Coins CoinGecko listed most recently, and the coins and sectors people search for most.",
    endpoints: ["/coins/list/new", "/coins/markets", "/search/trending"],
    how: [
      "Of the 100 newest listings, only coins that already have a price and at least $50,000 of 24 hour volume are shown.",
      "Trending searches are shown as CoinGecko ranks them.",
    ],
  },
  {
    id: "treasuries",
    title: "Company treasuries",
    shows: "Public companies and governments holding Bitcoin, Ether and Solana, and whether each added, reduced or held over the last 30 days.",
    endpoints: ["/companies/public_treasury/{coin}", "/entities/list", "/public_treasury/{entity}/transaction_history"],
    how: [
      "The 8 largest holders by value are shown for each coin. Each holder is matched to CoinGecko's entity list by ticker first, then by name.",
      "The 30 day change adds up every disclosed buy and sell dated in the last 30 days. Holders that could not be matched are shown without a change rather than with a guess.",
    ],
  },
  {
    id: "insights",
    title: "AI insights and news",
    shows: "CoinGecko's AI-written notes on what is moving individual coins, and the latest headlines.",
    endpoints: ["/insights", "/news"],
    how: ["Shown as CoinGecko publishes them, newest first, with repeated articles removed. Daybreak does not rewrite them."],
  },
  {
    id: "coin",
    title: "Coin pages",
    shows: "Price, holders, ownership, comparison with Bitcoin, futures bets, big DEX trades, smart money, liquidity, locked supply, AI insights and news for any coin.",
    endpoints: [
      "/search",
      "/coins/{id}",
      "/coins/{id}/market_chart",
      "/coins/{id}/supply_breakdown",
      "/derivatives/underlyings",
      "/onchain/networks/{network}/tokens/{address}/holders_chart",
      "/onchain/networks/{network}/tokens/{address}/top_holders",
      "/onchain/networks/{network}/tokens/{address}/trades",
      "/onchain/networks/{network}/tokens/{address}/top_traders",
      "/onchain/networks/{network}/tokens/{address}/pools",
      "/onchain/networks/solana/tokens/{address}/info",
      "/insights?coin_id=",
      "/news?coin_id=",
    ],
    how: [
      "The token's chain and contract come from its CoinGecko listing, so on-chain sections only appear for coins that exist as a token.",
      "Ownership reads the share held by the 10 largest wallets: 60% or more is very concentrated, 35% or more fairly concentrated, 20% or more moderately concentrated, below that widely spread.",
      "Each of the 10 largest wallets shows the label CoinGecko gives it, when there is one. Labels naming a hot, cold or deposit wallet or a known exchange (such as Binance or Coinbase) are shown as exchange wallets; pool, liquidity, LP, AMM and staking labels as pools; and non-circulating, lock, vesting, team, treasury, foundation, multisig, escrow or reserve labels as locked. Exchange and pool wallets hold coins for many people, so their share is named and the ownership read is given without them. Labels that only number a wallet, such as \"Wallet 3\", say nothing about it and are not shown. CoinGecko labels only some wallets, many on Ethereum and Base and few on Solana, so an unlabelled wallet can still be an exchange or a pool.",
      "The safety check on Solana tokens uses the same rules as New on Solana, with holders, the 10 largest wallets and liquidity taken from the coin page itself, so the numbers match the sections below it. When exchange and pool wallets are among the 10 largest, their share is named.",
      "Big DEX trades use the same rule as whale watch: single swaps over $10,000 in the token's on-chain pools. When there are none, the largest swap over $1,000 is shown instead.",
      "Liquidity adds up the money in the token's on-chain pools: under $50,000 is very thin, under $500,000 thin, under $5 million moderate, above that deep.",
      "Smart money lists the 20 wallets with the largest realized profit on the token. Whether they are taking profit or still adding compares what they sold with what they bought, with a 10% margin.",
      "Locked supply groups the non-circulating wallets CoinGecko has labelled (team, investors, emissions). Wallets CoinGecko flags as unusual are left out, and the section only appears when labelled wallets exist.",
    ],
  },
  {
    id: "wallet",
    title: "Wallet lookup",
    shows: "Holdings, today's change, holder trends and profit and loss for any Solana or EVM address you paste, and what kind of address it is.",
    endpoints: [
      "/onchain/wallets/{address}/balances",
      "/onchain/wallets/{address}/pnl",
      "/onchain/networks/{network}/tokens/{address}/info",
      "/onchain/networks/{network}/tokens/{address}/top_holders",
      "/coins/markets",
    ],
    how: [
      "EVM addresses are checked on Ethereum, Base, Arbitrum, Optimism, Polygon, BNB Chain and Avalanche. Holdings under $1 are left out.",
      "Today's change is the change in value from 24 hour price moves only. It does not count tokens bought or sold during the day, which balances cannot show.",
      "Tokens that cannot be sold are hidden from the total and listed separately with the reason: CoinGecko flags it as a honeypot; it is not listed on CoinGecko but uses the ticker of a top 250 coin; its pools hold less than twice the stake, so selling it would return less than half its claimed value; or it is not listed and its issuer can freeze transfers. Coins listed on CoinGecko are never hidden.",
      "Token addresses: if the pasted address is a token contract (CoinGecko has token data for it on Solana, or on any of the EVM chains above), Daybreak says so and links to the token's page instead of reading it as a wallet.",
      "Exchange, pool and locked wallets: Daybreak looks for the address among the largest holders (top 40 on Solana, 50 elsewhere) of the wallet's 5 largest tokens. If CoinGecko labels it there as an exchange wallet (such as Hot Wallet or Cold Wallet), a pool or staking contract, or a locked, team or treasury wallet, the page says so, using the same label rules as coin pages. Other labels are ignored.",
      "Bot-like trading: an address with 50,000 or more DEX trades in its CoinGecko profit and loss data is described as most likely an automated trading bot or market maker. Active people rarely pass a few thousand trades; the market makers we checked had hundreds of thousands to millions.",
    ],
    limits: [
      "Only addresses CoinGecko labels can be named. An unlabelled exchange wallet, or one that is not among the largest holders of its tokens, reads as a normal wallet.",
      "The bot check counts trades only; it cannot tell a bot that trades rarely from a person.",
    ],
  },
  {
    id: "videos",
    title: "Video briefings",
    shows: "A short motion video of today's market, or of any single coin, in 16:9, 9:16 or 1:1.",
    endpoints: ["The same data as the pages above"],
    how: [
      "Every scene is built from the same loaders as the pages, so a number in the video matches the number on the site.",
      "The What's unusual today scene shows up to three of the section's items and is left out of the video on a calm day.",
      "Videos are rendered to MP4 in your own browser with Remotion; nothing is uploaded. The music and sound effects are synthesized by Daybreak's own code.",
    ],
  },
  {
    id: "freshness",
    title: "Freshness and caching",
    shows: "How current the numbers are.",
    endpoints: [],
    how: [
      "CoinGecko responses are cached for as long as the data stays current: prices and markets for 1 to 5 minutes, news and insights for 10 to 15 minutes, holder charts for an hour, treasury transactions and category lists for 6 hours, and the list of companies for a day.",
      "The heaviest views (money flows and both narrative lists, the TradFi comparison, whale watch and New on Solana) are recalculated every 15 minutes by a scheduled job, so visitors read a stored result instead of waiting for a cold calculation.",
      "When a source fails, that section says the data is unavailable instead of showing zeros or stale guesses.",
    ],
  },
];

export default function MethodologyPage() {
  return (
    <div className="relative">
      <div className="daybreak-glow" aria-hidden />
      <div className="relative mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
        <header className="max-w-2xl">
          <p className="eyebrow">Methodology</p>
          <h1 className="mt-3 text-3xl font-medium tracking-[-0.03em] sm:text-4xl">How Daybreak gets its numbers</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-text-2">
            Every number on Daybreak comes from the CoinGecko API. This page lists, for each section, which endpoints it uses, how the numbers are calculated and what they leave
            out. Nothing is estimated or filled in: when data is missing, the section says so.
          </p>
        </header>

        <nav aria-label="Sections" className="mt-8 flex flex-wrap gap-1.5">
          {METHODS.map((m) => (
            <a key={m.id} href={`#${m.id}`} className="rounded-md border border-line bg-surface/60 px-2.5 py-1 text-xs text-text-2 transition-colors hover:border-line-strong hover:text-text">
              {m.title}
            </a>
          ))}
        </nav>

        <div className="mt-8 space-y-4">
          {METHODS.map((m) => (
            <section key={m.id} id={m.id} className="card scroll-mt-24 p-5 sm:p-6">
              <h2 className="text-lg font-medium tracking-[-0.01em] text-text">{m.title}</h2>
              <p className="mt-1 text-sm leading-relaxed text-text-2">{m.shows}</p>
              {m.endpoints.length > 0 && (
                <div className="mt-4">
                  <p className="text-[11px] text-text-3">CoinGecko endpoints</p>
                  <ul className="mt-1.5 flex flex-wrap gap-1.5">
                    {m.endpoints.map((e) => (
                      <li key={e} className="num break-all rounded-md bg-surface-3 px-1.5 py-0.5 text-[11px] text-text-2">
                        {e}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              <div className="mt-4">
                <p className="text-[11px] text-text-3">How it is calculated</p>
                <ul className="mt-1.5 space-y-2">
                  {m.how.map((h, i) => (
                    <li key={i} className="flex gap-2.5 text-sm leading-relaxed text-text-2">
                      <span className="mt-2 size-1 shrink-0 rounded-full bg-accent" aria-hidden />
                      <span>{h}</span>
                    </li>
                  ))}
                </ul>
              </div>
              {m.limits && (
                <div className="mt-4 rounded-lg border border-line bg-bg/40 px-3 py-2.5">
                  <p className="text-[11px] text-text-3">Limits</p>
                  {m.limits.map((l) => (
                    <p key={l} className="mt-1 text-sm leading-relaxed text-text-2">
                      {l}
                    </p>
                  ))}
                </div>
              )}
            </section>
          ))}
        </div>

        <p className="mt-8 text-sm text-text-3">
          Data powered by{" "}
          <a href={COINGECKO_API_URL} target="_blank" rel="noopener" className="text-text-2 underline decoration-line-strong underline-offset-2 hover:text-text">
            CoinGecko API
          </a>
          . Back to{" "}
          <Link href="/" className="text-text-2 underline decoration-line-strong underline-offset-2 hover:text-text">
            Today
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
