-- Last-good snapshots of upstream data (GitHub sky, HTB/THM stats, presence).
-- The Cache API is a no-op on *.workers.dev, so snapshots live here and visitors only ever read them.
CREATE TABLE snapshots (
  key TEXT PRIMARY KEY,
  body TEXT NOT NULL,
  updated_at INTEGER NOT NULL
);
