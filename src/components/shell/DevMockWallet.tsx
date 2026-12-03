"use client";

import { useEffect } from "react";

/** Development only: registers a test wallet when the URL has ?mockWallet=1 (or =signin). */
export function DevMockWallet() {
  useEffect(() => {
    if (process.env.NODE_ENV === "production") return;
    const mode = new URLSearchParams(window.location.search).get("mockWallet");
    if (!mode) return;
    // The import is async, so cleanup may run before it resolves (e.g. React's dev double-run).
    let cancelled = false;
    let unregister: (() => void) | undefined;
    import("@/lib/wallet/mock").then(({ registerMockWallet }) => {
      if (!cancelled) unregister = registerMockWallet(mode === "signin" ? "signin" : "message");
    });
    return () => {
      cancelled = true;
      unregister?.();
    };
  }, []);
  return null;
}
