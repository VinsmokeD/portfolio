-- One bounded row per internal feed, independent of visitor count.
CREATE TABLE IF NOT EXISTS refresh_leases (
  feed TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);
