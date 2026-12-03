import { createClient, type Client } from "@libsql/client";
import { mkdirSync } from "node:fs";
import path from "node:path";

let client: Client | null = null;
let migrated: Promise<void> | null = null;

export function db(): Client {
  if (client) return client;
  const url = process.env.DATABASE_URL || "file:./data/daybreak.db";
  if (url.startsWith("file:")) mkdirSync(path.dirname(url.slice(5)), { recursive: true });
  client = createClient({ url, authToken: process.env.DATABASE_AUTH_TOKEN || undefined });
  return client;
}

const MIGRATIONS = [
  `CREATE TABLE IF NOT EXISTS api_cache (
     key TEXT PRIMARY KEY,
     body TEXT NOT NULL,
     fetched_at INTEGER NOT NULL,
     expires_at INTEGER NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS kv (
     key TEXT PRIMARY KEY,
     value TEXT NOT NULL,
     updated_at INTEGER NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS rate_limits (
     key TEXT PRIMARY KEY,
     window_start INTEGER NOT NULL,
     count INTEGER NOT NULL
   )`,
];

export function migrate(): Promise<void> {
  if (!migrated) {
    migrated = (async () => {
      const c = db();
      for (const sql of MIGRATIONS) await c.execute(sql);
    })().catch((e) => {
      migrated = null;
      throw e;
    });
  }
  return migrated;
}
