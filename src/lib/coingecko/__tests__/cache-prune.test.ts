import { beforeAll, describe, expect, it } from "vitest";
import { db, migrate } from "../../db";
import { pruneApiCache } from "../client";

beforeAll(async () => {
  process.env.DATABASE_URL = ":memory:";
  await migrate();
});

describe("pruneApiCache", () => {
  it("deletes expired responses and keeps fresh ones", async () => {
    const now = 1_000_000;
    for (const [key, expiresAt] of [["/old", now - 1], ["/edge", now], ["/fresh", now + 60_000]] as const) {
      await db().execute({
        sql: "INSERT INTO api_cache (key, body, fetched_at, expires_at) VALUES (?, '{}', ?, ?)",
        args: [key, now - 120_000, expiresAt],
      });
    }
    expect(await pruneApiCache(now)).toBe(2);
    const left = await db().execute("SELECT key FROM api_cache");
    expect(left.rows.map((r) => r.key)).toEqual(["/fresh"]);
  });
});
