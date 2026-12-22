-- The maze replaces the capture-the-flag. One row of totals: single runs are never kept, so it cannot grow.
DROP TABLE hall_of_fame;
CREATE TABLE maze (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  runs INTEGER NOT NULL DEFAULT 0,
  unseen INTEGER NOT NULL DEFAULT 0,
  best INTEGER -- fastest unseen run, in milliseconds
);
INSERT INTO maze (id) VALUES (1);

-- Probes keep only what the page shows: when, what was looked for, and the country.
DROP INDEX attack_events_at;
ALTER TABLE attack_events RENAME TO probes;
ALTER TABLE probes DROP COLUMN lat;
ALTER TABLE probes DROP COLUMN lon;
ALTER TABLE probes DROP COLUMN asn;
ALTER TABLE probes DROP COLUMN colo;
CREATE INDEX probes_at ON probes (at);
