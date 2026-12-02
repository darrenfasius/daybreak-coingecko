# Signal: build plan

Hackathon: CoinGecko × Superteam Long Tail, Analytics, Data & Media track. Deadline ~15 Dec 2026.
Judging: usefulness · CoinGecko data at work · execution (runs from README) · Solana integration · design and a 3-minute demo.
Track lens: **is the insight original and accurate, and would people share it?**

## Principles

1. The **insight** is the product, the video is how it travels. Every video ends on one shareable sentence.
2. No invented numbers. Every figure on screen or in a video traces back to a CoinGecko response.
3. Explainable: every score ships with its reasons, and the method is documented in SCORING.md.
4. Every phase ends with something that runs end to end.

## Phases

| # | Scope | Status |
| --- | --- | --- |
| 1 | Setup, design tokens, CoinGecko client + cache, Surprise Score (movers, new pools, narratives) with tests, ingestion, feed v0 | done |
| 2 | Remotion: animation primitives, Mover Card template (zod props), Studio with live Player and a props panel generated from the schema | |
| 3 | New Pool Card, Narrative Shift Card, Recap composition (3–5 clips, intro, outro) | |
| 4 | Wallet connect (wallet adapter) → CoinGecko wallet balances → auto-follow; Follows page; feed with looping mini videos | |
| 5 | AI chat with tools (get_feed, explain_event, get_token_data, follow, create_video, update_video), answers grounded in tool data only | |
| 6 | Instant alerts (threshold crossing via cron), browser MP4 export, Solana Action/Blink share, polish, README screenshots, sample renders, deploy | |

## Ideas worth adding if time allows

- **Copycat swarms**: news spawns many look-alike tokens within hours (seen in live data: about 9 "Buffett" tokens
  inside 2 hours). Cluster new pools by name and report the swarm as one story.
- **Unlisted badge**: tokens without a CoinGecko coin listing are flagged on cards (done in v0).
- Holder growth as a fourth new-pool signal once holder history exists for the token.
