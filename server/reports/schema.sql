-- Trip reports people chose to share. No names, no exact spots, no IP addresses.
CREATE TABLE IF NOT EXISTS trips (
  id TEXT PRIMARY KEY,            -- random, made on the phone
  sender TEXT NOT NULL,           -- hash of a random code kept on the phone; lets that phone fix or delete its reports
  received TEXT NOT NULL,         -- day only (UTC)
  body TEXT NOT NULL              -- the cleaned report (JSON, docs/TRIP-REPORTS.md)
);
CREATE INDEX IF NOT EXISTS trips_sender ON trips (sender, received);
CREATE INDEX IF NOT EXISTS trips_received ON trips (received);
