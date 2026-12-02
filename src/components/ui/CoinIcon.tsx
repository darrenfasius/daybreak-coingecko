"use client";

import { useState } from "react";

/** Coin/token logo with a lettered fallback when there is no image or it fails to load. */
export function CoinIcon({ src, symbol, size = 24 }: { src: string | null | undefined; symbol: string; size?: number }) {
  const [failed, setFailed] = useState(false);
  if (!src || failed) {
    return (
      <span
        aria-hidden
        className="inline-flex shrink-0 items-center justify-center rounded-full bg-surface-3 font-medium text-text-2"
        style={{ width: size, height: size, fontSize: size * 0.38 }}
      >
        {symbol.slice(0, 2).toUpperCase()}
      </span>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- remote logos from many CoinGecko hosts
    <img
      src={src}
      alt=""
      width={size}
      height={size}
      loading="lazy"
      onError={() => setFailed(true)}
      className="shrink-0 rounded-full bg-surface-3 object-cover"
      style={{ width: size, height: size }}
    />
  );
}
