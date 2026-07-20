CREATE TABLE IF NOT EXISTS signatures (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  nickname TEXT NOT NULL CHECK(length(nickname) BETWEEN 1 AND 30),
  message TEXT CHECK(message IS NULL OR length(message) <= 300),
  fingerprint TEXT NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX IF NOT EXISTS idx_signatures_created_at
  ON signatures(created_at);

CREATE INDEX IF NOT EXISTS idx_signatures_fingerprint
  ON signatures(fingerprint);
