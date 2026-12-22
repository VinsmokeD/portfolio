-- The maze replaces the capture-the-flag. A run is a time, a length and an alert count: no name, no address.
DROP TABLE hall_of_fame;
CREATE TABLE runs (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  at TEXT NOT NULL DEFAULT (strftime('%Y-%m-%dT%H:%M:%SZ', 'now')),
  ms INTEGER NOT NULL,
  steps INTEGER NOT NULL,
  alerts INTEGER NOT NULL
);
CREATE INDEX runs_by_time ON runs (alerts, ms);

-- Probes keep only what the page shows: when, what was looked for, and the country.
DROP INDEX attack_events_at;
ALTER TABLE attack_events RENAME TO probes;
ALTER TABLE probes DROP COLUMN lat;
ALTER TABLE probes DROP COLUMN lon;
ALTER TABLE probes DROP COLUMN asn;
ALTER TABLE probes DROP COLUMN colo;
CREATE INDEX probes_at ON probes (at);
