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
      "INSERT INTO snapshots (key, body, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO UPDATE SET body = excluded.body, updated_at = excluded.updated_at",
    )
    .bind(key, JSON.stringify(value), now)
    .run();
}

/** Stores a value only if the key has none yet. Never replaces data another request or the cron wrote. */
export async function writeSnapshotIfAbsent(db: D1Database, key: string, value: unknown, now = Date.now()) {
  await db
    .prepare("INSERT INTO snapshots (key, body, updated_at) VALUES (?, ?, ?) ON CONFLICT(key) DO NOTHING")
    .bind(key, JSON.stringify(value), now)
    .run();
}

/**
 * Claims the next refresh of a snapshot: moves its timestamp forward only if nobody changed it since it was
 * read. True means this request should refresh; false means another one already is (or did).
 */
export async function claimSnapshot(db: D1Database, key: string, seenUpdatedAt: number, now = Date.now()) {
  const res = await db
    .prepare("UPDATE snapshots SET updated_at = ? WHERE key = ? AND updated_at = ?")
    .bind(now, key, seenUpdatedAt)
    .run();
  return (res.meta.changes ?? 0) > 0;
}
