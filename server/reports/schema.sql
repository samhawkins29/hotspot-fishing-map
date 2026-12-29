-- Trip reports people chose to share. No names, no exact spots, no IP addresses.
CREATE TABLE IF NOT EXISTS trips (
  id TEXT PRIMARY KEY,            -- random, made on the phone
  sender TEXT NOT NULL,           -- hash of a random code kept on the phone; lets that phone fix or delete its reports
  received TEXT NOT NULL,         -- day only (UTC)
  body TEXT NOT NULL              -- the cleaned report (JSON, docs/TRIP-REPORTS.md)
);
CREATE INDEX IF NOT EXISTS trips_sender ON trips (sender, received);
-- Deleted reports: only the random codes, for 30 days, so a copy still on its way on a weak signal is refused.
CREATE TABLE IF NOT EXISTS gone (
  id TEXT NOT NULL,
  sender TEXT NOT NULL,
  day TEXT NOT NULL,
  PRIMARY KEY (id, sender)
);
CREATE INDEX IF NOT EXISTS gone_day ON gone (day);
-- New reports a day, counted here so checking the limit reads one row.
CREATE TABLE IF NOT EXISTS days (day TEXT PRIMARY KEY, n INTEGER NOT NULL);
