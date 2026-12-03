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
  `CREATE TABLE IF NOT EXISTS liquidity_snapshots (
     subject TEXT NOT NULL,
     ts INTEGER NOT NULL,
     reserve_usd REAL,
     price_usd REAL,
     fdv_usd REAL,
     volume_h24 REAL,
     PRIMARY KEY (subject, ts)
   )`,
  `CREATE TABLE IF NOT EXISTS events (
     id TEXT PRIMARY KEY,
     kind TEXT NOT NULL,
     subject_id TEXT NOT NULL,
     title TEXT NOT NULL,
     symbol TEXT,
     image_url TEXT,
     score INTEGER NOT NULL,
     surprise REAL NOT NULL,
     direction TEXT,
     reasons TEXT NOT NULL,
     components TEXT NOT NULL,
     data TEXT NOT NULL,
     detected_at INTEGER NOT NULL,
     window_start INTEGER NOT NULL
   )`,
  `CREATE INDEX IF NOT EXISTS events_detected ON events (detected_at DESC)`,
  `CREATE INDEX IF NOT EXISTS events_subject ON events (subject_id, detected_at DESC)`,
  `CREATE TABLE IF NOT EXISTS kv (
     key TEXT PRIMARY KEY,
     value TEXT NOT NULL,
     updated_at INTEGER NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS auth_nonces (
     nonce TEXT PRIMARY KEY,
     expires_at INTEGER NOT NULL,
     used_at INTEGER
   )`,
  `CREATE TABLE IF NOT EXISTS user_prefs (
     address TEXT PRIMARY KEY,
     topics TEXT NOT NULL,
     format TEXT NOT NULL,
     updated_at INTEGER NOT NULL
   )`,
  `CREATE TABLE IF NOT EXISTS ingest_runs (
     id INTEGER PRIMARY KEY AUTOINCREMENT,
     started_at INTEGER NOT NULL,
     finished_at INTEGER,
     api_calls INTEGER,
     cache_hits INTEGER,
     summary TEXT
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
