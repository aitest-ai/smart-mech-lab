CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role TEXT NOT NULL,               -- student / teacher / admin
  login TEXT UNIQUE,                -- 老師、管理員的帳號；學生是 cls#seat
  name TEXT NOT NULL,
  cls TEXT, seat INTEGER, sid TEXT,
  pw_hash TEXT, salt TEXT,
  active INTEGER NOT NULL DEFAULT 1,
  created_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS classes (cls TEXT PRIMARY KEY, owner_id INTEGER, created_at INTEGER);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user_id INTEGER NOT NULL, created_at INTEGER NOT NULL, last_at INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS sessions_user ON sessions(user_id);
CREATE TABLE IF NOT EXISTS saves (user_id INTEGER PRIMARY KEY, data TEXT, project TEXT, updated_at INTEGER);
CREATE TABLE IF NOT EXISTS versions (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, kind TEXT NOT NULL,            -- test（練習場）/ exam（檢定）/ paint（換裝）
  project TEXT, stats TEXT, result TEXT, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS versions_user ON versions(user_id, id);
CREATE TABLE IF NOT EXISTS telemetry (
  user_id INTEGER NOT NULL, day TEXT NOT NULL, active_ms INTEGER NOT NULL DEFAULT 0, edits INTEGER NOT NULL DEFAULT 0,
  tests INTEGER NOT NULL DEFAULT 0, uploads INTEGER NOT NULL DEFAULT 0, PRIMARY KEY (user_id, day)
);
CREATE TABLE IF NOT EXISTS exams (
  id INTEGER PRIMARY KEY AUTOINCREMENT, user_id INTEGER NOT NULL, task TEXT NOT NULL, score INTEGER NOT NULL,
  n_right INTEGER NOT NULL DEFAULT 0, n_ask INTEGER NOT NULL DEFAULT 0, n_fuss INTEGER NOT NULL DEFAULT 0, n_miss INTEGER NOT NULL DEFAULT 0, n_harm INTEGER NOT NULL DEFAULT 0,
  used INTEGER, ex TEXT, stats TEXT, seed INTEGER NOT NULL, created_at INTEGER NOT NULL
);
CREATE INDEX IF NOT EXISTS exams_user ON exams(user_id, task, id);
CREATE TABLE IF NOT EXISTS settings (owner_id INTEGER NOT NULL, key TEXT NOT NULL, value TEXT, PRIMARY KEY (owner_id, key));
