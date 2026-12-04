import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";

const key = process.env.COINGECKO_API_KEY?.trim();
if (!key) throw new Error("COINGECKO_API_KEY missing");
const base = "https://pro-api.coingecko.com/api/v3";
const dir = path.resolve("src/lib/coingecko/__tests__/fixtures");
mkdirSync(dir, { recursive: true });

const trim = (x: unknown, n = 5): unknown => (Array.isArray(x) ? x.slice(0, n).map((y) => trim(y, n)) : x && typeof x === "object" ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, trim(v, n)])) : x);

const endpoints: Record<string, string> = {
  global: "/global",
  market_cap_chart: "/global/market_cap_chart?days=7&vs_currency=usd",
  fear_greed: "/global/fear_and_greed_chart?days=7",
  defi: "/global/decentralized_finance_defi",
  coin_markets: "/coins/markets?vs_currency=usd&per_page=5&sparkline=true&price_change_percentage=24h,7d,30d",
  coin_chart: "/coins/bitcoin/market_chart?vs_currency=usd&days=2",
  gainers_losers: "/coins/top_gainers_losers?vs_currency=usd&duration=24h&top_coins=1000",
  new_coins: "/coins/list/new",
  categories: "/coins/categories",
  trending: "/search/trending",
  underlyings: "/derivatives/underlyings?per_page=5&order=open_interest_desc&underlying_type=coin",
  insights: "/insights",
  news: "/news",
  rwa_markets: "/rwas/markets?per_page=5",
  rwa_chart: "/rwas/gold/market_chart?vs_currency=usd&days=2",
  treasury: "/companies/public_treasury/bitcoin",
  entities: "/entities/list?per_page=5",
  treasury_tx: "/public_treasury/strategy/transaction_history?coin_ids=bitcoin&per_page=5&order=date_desc",
  wallet_balances: "/onchain/wallets/5oNhn2ESFHgg52xiEKBt93cEEnbsoUoekcxXsWpLbHUJ/balances?networks=solana&per_page=5",
  wallet_pnl: "/onchain/wallets/5oNhn2ESFHgg52xiEKBt93cEEnbsoUoekcxXsWpLbHUJ/pnl?networks=solana&per_page=5",
  wallet_pnl_traded: "/onchain/wallets/0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045/pnl?networks=eth,base,arbitrum,optimism,polygon_pos,bsc,avax&sort=unrealized_pnl_usd_desc&per_page=5",
  token_info: "/onchain/networks/solana/tokens/EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v/info",
  search: "/search?query=jup",
  coin_detail: "/coins/jupiter-exchange-solana?localization=false&tickers=false&community_data=false&developer_data=false&market_data=true",
  coin_insights: "/insights?coin_id=solana&per_page=5",
  coin_news: "/news?coin_id=solana",
  top_holders: "/onchain/networks/solana/tokens/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN/top_holders?holders=5",
  holders_chart: "/onchain/networks/solana/tokens/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN/holders_chart?days=7",
  supply_breakdown: "/coins/hyperliquid/supply_breakdown",
  supply_breakdown_empty: "/coins/jupiter-exchange-solana/supply_breakdown",
  top_traders: "/onchain/networks/solana/tokens/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN/top_traders?traders=5&sort=realized_pnl_usd_desc&include_address_label=true",
  token_trades: "/onchain/networks/solana/tokens/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN/trades?trade_volume_in_usd_greater_than=10000",
  token_pools: "/onchain/networks/solana/tokens/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN/pools?page=1",
  onchain_tokens: "/onchain/networks/solana/tokens/multi/JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN,EKpQGSJtjMFqKZ9KQanSqYXRcF8fBopzLHYxdM65zcjm",
  token_info_full: "/onchain/networks/solana/tokens/DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263/info",
  new_pools_screen: "/onchain/pools/megafilter?networks=solana&pool_created_hour_max=24&reserve_in_usd_min=10000&h24_volume_usd_min=100000&sort=h24_volume_usd_desc&include=base_token&page=1",
  trending_pools: "/onchain/networks/solana/trending_pools?include=base_token&duration=24h&page=1",
};

const only = new Set(process.argv.slice(2));
const unknown = [...only].filter((n) => !(n in endpoints));
if (unknown.length) throw new Error(`Unknown fixture: ${unknown.join(", ")}`);

for (const [name, p] of Object.entries(endpoints)) {
  if (only.size && !only.has(name)) continue;
  const res = await fetch(base + p, { headers: { "x-cg-pro-api-key": key } });
  if (!res.ok) throw new Error(`${name}: ${res.status}`);
  const body = await res.json();
  writeFileSync(path.join(dir, `${name}.json`), JSON.stringify(trim(body)));
  console.log("saved", name);
}
