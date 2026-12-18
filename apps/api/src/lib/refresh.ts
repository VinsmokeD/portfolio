import { readSnapshot, writeSnapshot } from "./snapshot.ts";

// Across isolates the conditional write awards one refresh lease. A crashed owner
// loses the lease automatically. Concurrent readers never wait for upstream I/O.
export async function refreshIfDue<T>(
  db: D1Database,
  key: string,
  ttl: number,
  load: () => Promise<T>,
  fallback: T,
  now = Date.now(),
): Promise<T> {
  const previous = await readSnapshot<T>(db, key);
  if (previous && previous.updatedAt > now - ttl && previous.updatedAt <= now) return previous.value;
  const result = await db
    .prepare(
      "INSERT INTO refresh_leases(feed,expires_at) VALUES (?,?) ON CONFLICT(feed) DO UPDATE SET expires_at=excluded.expires_at WHERE refresh_leases.expires_at <= ?",
    )
    .bind(key, now + ttl, now)
    .run();
  if (!result.meta.changes) return fallback;
  const value = await load().catch(() => fallback);
  await writeSnapshot(db, key, value, now);
  return value;
}
