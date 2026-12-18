/** Small last-good store in D1. Reads are free-tier cheap; writes only come from the cron or a stale refresh. */
export interface Snapshot<T> {
  value: T;
  updatedAt: number;
}

export async function readSnapshot<T>(db: D1Database, key: string): Promise<Snapshot<T> | null> {
  const row = await db
    .prepare("SELECT body, updated_at AS updatedAt FROM snapshots WHERE key = ?")
    .bind(key)
    .first<{ body: string; updatedAt: number }>();
  return row ? { value: JSON.parse(row.body) as T, updatedAt: row.updatedAt } : null;
}

export async function writeSnapshot(db: D1Database, key: string, value: unknown, now = Date.now()): Promise<void> {
  await db
    .prepare(
      "INSERT INTO snapshots (key, body, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at WHERE excluded.updated_at >= snapshots.updated_at",
    )
    .bind(key, JSON.stringify(value), now)
    .run();
}
