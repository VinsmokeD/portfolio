-- Hall of fame for the hidden capture-the-flag.
CREATE TABLE hall_of_fame (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  handle TEXT NOT NULL,
  flag_index INTEGER NOT NULL,
  country TEXT,
  solved_at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  UNIQUE (handle, flag_index)
);
CREATE INDEX hall_of_fame_solved_at ON hall_of_fame (solved_at);

-- Probes against honeypot paths, for the live attack map.
-- No IP addresses are stored: only coarse location, network and what was probed.
CREATE TABLE attack_events (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  kind TEXT NOT NULL,
  country TEXT,
  colo TEXT,
  asn INTEGER,
  lat REAL,
  lon REAL
);
CREATE INDEX attack_events_at ON attack_events (at);
