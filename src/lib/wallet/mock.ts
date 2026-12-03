"use client";

import { ed25519 } from "@noble/curves/ed25519.js";
import { SolanaSignIn, SolanaSignMessage } from "@solana/wallet-standard-features";
import type { SolanaSignInInput } from "@solana/wallet-standard-features";
import { getWallets } from "@wallet-standard/app";
import type { Wallet, WalletAccount } from "@wallet-standard/base";
import { StandardConnect } from "@wallet-standard/features";
import bs58 from "bs58";
import { buildSiwsMessage } from "../auth/siws";
import { SOLANA_MAINNET } from "./standard";

/**
 * DEVELOPMENT ONLY. A Wallet Standard wallet with a throwaway in-memory key, so the
 * real sign-in flow can be tested in browsers without Phantom. Registered only when
 * not in production and the URL has ?mockWallet=1 (or =signin for the native signIn path).
 */
export function registerMockWallet(mode: "message" | "signin") {
  const { secretKey, publicKey } = ed25519.keygen();
  const account: WalletAccount = {
    address: bs58.encode(publicKey),
    publicKey,
    chains: [SOLANA_MAINNET],
    features: mode === "signin" ? [SolanaSignMessage, SolanaSignIn] : [SolanaSignMessage],
  };
  const signInFeature = {
    [SolanaSignIn]: {
      version: "1.0.0",
      signIn: async (...inputs: SolanaSignInInput[]) =>
        inputs.map((input) => {
          const message = new TextEncoder().encode(buildSiwsMessage({ ...input, domain: input.domain ?? location.host, address: account.address }));
          return { account, signedMessage: message, signature: ed25519.sign(message, secretKey) };
        }),
    },
  };
  const features: Wallet["features"] = {
    [StandardConnect]: { version: "1.0.0", connect: async () => ({ accounts: [account] }) },
    [SolanaSignMessage]: {
      version: "1.0.0",
      signMessage: async (...inputs: { message: Uint8Array }[]) =>
        inputs.map(({ message }) => ({ signedMessage: message, signature: ed25519.sign(message, secretKey) })),
    },
    ...(mode === "signin" ? signInFeature : {}),
  };
  const wallet: Wallet = {
    version: "1.0.0",
    name: mode === "signin" ? "Test Wallet (dev, signIn)" : "Test Wallet (dev)",
    icon: "data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAyNCAyNCI+PHJlY3Qgd2lkdGg9IjI0IiBoZWlnaHQ9IjI0IiByeD0iNiIgZmlsbD0iIzRkYTNmZiIvPjwvc3ZnPg==",
    chains: [SOLANA_MAINNET],
    features,
    accounts: [account],
  };
  return getWallets().register(wallet);
}
