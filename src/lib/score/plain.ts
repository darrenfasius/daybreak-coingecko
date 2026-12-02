/**
 * Plain-language helpers. Daybreak never shows sigma or z-scores to users; it says
 * how often something like this has happened, counted from the asset's own history.
 */

/**
 * "How rare is this?" from the actual history: `bigger` = how many past periods
 * were at least as extreme, out of `total`.
 * Examples:
 *   rarity(0, 41, "4-hour move", "7 days")  → "The biggest 4-hour move in the past 7 days"
 *   rarity(2, 41, ...)                      → "Only 2 bigger 4-hour moves in the past 7 days"
 *   rarity(4, 41, ...)                      → "Bigger than 90% of 4-hour moves in the past 7 days"
 *   rarity(20, 41, ...)                     → "A fairly normal 4-hour move for the past 7 days"
 */
export function rarity(bigger: number, total: number, unit: string, span: string): string {
  if (total <= 0) return "";
  if (bigger === 0) return `The biggest ${unit} in the past ${span}`;
  if (bigger <= 2) return `Only ${bigger} bigger ${unit}${bigger > 1 ? "s" : ""} in the past ${span}`;
  const pct = Math.floor(100 * (1 - bigger / total));
  if (pct < 80) return `A fairly normal ${unit} for the past ${span}`;
  return `Bigger than ${pct}% of ${unit}s in the past ${span}`;
}

/** "7 days", "3 days", "30 days" from a number of hours of history. */
export function spanLabel(hours: number): string {
  const days = Math.max(1, Math.round(hours / 24));
  return `${days} day${days > 1 ? "s" : ""}`;
}

/** Plain label for a 0–100 surprise score. New-pool scores are cohort percentiles. */
export function scoreLabel(kind: "mover" | "new_pool" | "narrative", score: number): string {
  if (kind === "new_pool") return `Top ${Math.max(1, 100 - score)}%`;
  if (score >= 85) return "Extremely rare";
  if (score >= 65) return "Very rare";
  if (score >= 45) return "Rare";
  if (score >= 25) return "A bit unusual";
  return "Normal";
}

/** One sentence explaining what the score means for this kind of story. */
export function scoreExplainer(kind: "mover" | "new_pool" | "narrative"): string {
  if (kind === "new_pool")
    return "How this launch ranks against every Solana pool launched in the last 48 hours. 99 = busier than 99% of them.";
  if (kind === "narrative") return "How unusual this sector's move against SOL is, compared with its own last 30 days. 0 = a normal day, 100 = extremely rare.";
  return "How unusual this is for this token, compared with its own last 7 days. 0 = a normal day, 100 = extremely rare.";
}
