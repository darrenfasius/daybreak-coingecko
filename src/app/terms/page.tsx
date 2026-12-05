import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { COINGECKO_API_URL } from "@/components/Attribution";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "The terms for using Daybreak: what it is, what it is not, where its data comes from and what it keeps.",
};

const EFFECTIVE = "5 December 2026";

const link = "text-text underline decoration-line-strong underline-offset-2 hover:decoration-text-3";

interface Term {
  id: string;
  title: string;
  body: ReactNode[];
}

const TERMS: Term[] = [
  {
    id: "about",
    title: "About these terms",
    body: [
      "Daybreak is a free, independent website that explains the crypto market in plain words. By using it you agree to these terms. If you do not agree, please do not use the site.",
      "Daybreak was built for the CoinGecko × Superteam Long Tail hackathon. It is not run by, endorsed by or affiliated with CoinGecko or Superteam.",
    ],
  },
  {
    id: "not-advice",
    title: "Not financial advice",
    body: [
      "Everything on Daybreak is general information for education. Nothing on the site, in its shared images or in its videos is financial, investment, legal or tax advice, or a recommendation to buy, sell or hold any asset.",
      "Crypto assets are volatile and you can lose all the money you put in. Make your own decisions, and talk to a licensed professional before acting on anything you read here.",
      "The Solana safety checks and the list of tokens that cannot be sold look for common warning signs only. A token that passes every check can still be a scam or lose its value, and a token with a warning can be legitimate.",
    ],
  },
  {
    id: "data",
    title: "Where the data comes from",
    body: [
      <>
        All market and on-chain data comes from the{" "}
        <a href={COINGECKO_API_URL} target="_blank" rel="noopener" className={link}>
          CoinGecko API
        </a>
        . The plain-language sentences, readings and labels are calculated from that data by fixed rules, which the{" "}
        <Link href="/methodology" className={link}>
          Methodology
        </Link>{" "}
        page describes in full.
      </>,
      "Data can be delayed, incomplete or wrong, and Daybreak caches it for minutes to hours to stay within API limits. Check prices and balances with the original source before relying on them.",
      "AI insights and news are shown as CoinGecko publishes them. Daybreak does not write or verify them.",
    ],
  },
  {
    id: "use",
    title: "Using the site",
    body: [
      "You may use Daybreak for personal and commercial purposes, and you may share the images and videos it makes, as long as the CoinGecko attribution on them stays in place.",
      "Please do not overload the site, scrape it in bulk, try to get around its rate limits, or use it to break any law. Requests above the limits are refused for a short time.",
      "The wallet lookup only reads public blockchain data. Daybreak never asks for a private key, seed phrase or signature, and never moves funds. If anything claiming to be Daybreak asks for them, it is not Daybreak.",
    ],
  },
  {
    id: "privacy",
    title: "What Daybreak keeps",
    body: [
      "There are no accounts and no advertising or analytics trackers.",
      "To enforce rate limits, the server counts requests per IP address. Those counts are deleted after about an hour.",
      "Addresses you look up and coins you search for are sent to the CoinGecko API to fetch their data, and the responses may be cached on the server for a short time.",
      "Your video briefing choices (topics, format and sound) are saved in your own browser's local storage and never leave your device.",
      "Videos are rendered in your browser and are not uploaded. The video renderer, Remotion, reports usage to Remotion, including the address of the page.",
    ],
  },
  {
    id: "links",
    title: "Links to other sites",
    body: [
      "Daybreak links to CoinGecko, GeckoTerminal, news publishers, block explorers and project websites. Those sites have their own terms and are not under Daybreak's control.",
    ],
  },
  {
    id: "ownership",
    title: "Ownership",
    body: [
      "Market data belongs to CoinGecko and its sources. Coin names, logos and news content belong to their owners. Daybreak's own code, design, music and sound effects belong to their author.",
    ],
  },
  {
    id: "warranty",
    title: "No warranty and limited liability",
    body: [
      "Daybreak is provided as is and as available, without warranties of any kind, including accuracy, completeness, availability or fitness for a particular purpose.",
      "To the fullest extent the law allows, Daybreak and its author are not liable for any loss or damage arising from your use of the site or from relying on its content, including trading losses.",
    ],
  },
  {
    id: "changes",
    title: "Changes",
    body: [
      "The site may change, pause or stop at any time, for example when the hackathon ends. These terms may also be updated; the date at the top of this page shows when they last changed, and using the site after a change means you accept the new terms.",
    ],
  },
];

export default function TermsPage() {
  return (
    <div className="relative">
      <div className="daybreak-glow" aria-hidden />
      <div className="relative mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 sm:py-10">
        <header className="max-w-2xl">
          <p className="eyebrow">Terms of Service</p>
          <h1 className="mt-3 text-3xl font-medium tracking-[-0.03em] sm:text-4xl">The terms for using Daybreak</h1>
          <p className="mt-3 text-[15px] leading-relaxed text-text-2">
            Short version: Daybreak explains public market data, it is not financial advice, it never touches your funds, and it keeps almost nothing about you.
          </p>
          <p className="mt-2 text-xs text-text-3">Last updated {EFFECTIVE}</p>
        </header>

        <nav aria-label="Sections" className="mt-8 flex flex-wrap gap-1.5">
          {TERMS.map((t) => (
            <a key={t.id} href={`#${t.id}`} className="rounded-md border border-line bg-surface/60 px-2.5 py-1 text-xs text-text-2 transition-colors hover:border-line-strong hover:text-text">
              {t.title}
            </a>
          ))}
        </nav>

        <div className="mt-8 space-y-4">
          {TERMS.map((t, i) => (
            <section key={t.id} id={t.id} className="card scroll-mt-24 p-5 sm:p-6">
              <h2 className="flex items-baseline gap-2.5 text-lg font-medium tracking-[-0.01em] text-text">
                <span aria-hidden className="num text-sm text-text-3">
                  {i + 1}.
                </span>
                {t.title}
              </h2>
              <div className="mt-3 space-y-2.5">
                {t.body.map((b, j) => (
                  <p key={j} className="text-sm leading-relaxed text-text-2">
                    {b}
                  </p>
                ))}
              </div>
            </section>
          ))}
        </div>

        <p className="mt-8 text-sm text-text-3">
          Back to{" "}
          <Link href="/" className="text-text-2 underline decoration-line-strong underline-offset-2 hover:text-text">
            Today
          </Link>
          .
        </p>
      </div>
    </div>
  );
}
