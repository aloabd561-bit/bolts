-- BOLTS game server database (Cloudflare D1). Times are in milliseconds.
CREATE TABLE IF NOT EXISTS users (
  id TEXT PRIMARY KEY,      -- username in lower case, URL-encoded
  name TEXT NOT NULL,       -- username as the player typed it
  salt TEXT NOT NULL,
  verifier TEXT NOT NULL,   -- SHA-256 of the key the player's browser makes from the password
  created INTEGER NOT NULL,
  fails INTEGER NOT NULL DEFAULT 0,
  fail_t INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE IF NOT EXISTS sessions (token TEXT PRIMARY KEY, user TEXT NOT NULL, t INTEGER NOT NULL); -- token is stored hashed
CREATE TABLE IF NOT EXISTS account_saves (user TEXT PRIMARY KEY, data TEXT NOT NULL, t INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS saves (id TEXT PRIMARY KEY, data TEXT NOT NULL, t INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS rooms (code TEXT PRIMARY KEY, host TEXT NOT NULL, mode TEXT NOT NULL, players INTEGER NOT NULL, max INTEGER NOT NULL, t INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS presence (code TEXT PRIMARY KEY, name TEXT NOT NULL, level INTEGER NOT NULL, room TEXT, t INTEGER NOT NULL);
