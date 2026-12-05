import "server-only";
import { buildUnusual, type UnusualToday } from "../unusual";
import { getFlows } from "./flows";
import { getAssetDetail } from "./overview";
import { getSentiment } from "./sections";

export async function getUnusual(): Promise<UnusualToday> {
  const [top20, sentiment, bitcoin] = await Promise.allSettled([getFlows("top20"), getSentiment(), getAssetDetail("bitcoin")]);
  const narratives = top20.status === "fulfilled" ? top20.value.buckets : (await getFlows("main")).buckets;
  return buildUnusual({
    narratives,
    sentiment: sentiment.status === "fulfilled" ? sentiment.value : null,
    bitcoin24hPct: bitcoin.status === "fulfilled" ? bitcoin.value.change["1D"]?.pct : null,
  });
}
