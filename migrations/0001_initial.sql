CREATE TABLE user (id TEXT PRIMARY KEY, name TEXT NOT NULL, email TEXT NOT NULL UNIQUE, emailVerified INTEGER NOT NULL, image TEXT, createdAt DATE NOT NULL, updatedAt DATE NOT NULL);
CREATE TABLE session (id TEXT PRIMARY KEY, expiresAt DATE NOT NULL, token TEXT NOT NULL UNIQUE, createdAt DATE NOT NULL, updatedAt DATE NOT NULL, ipAddress TEXT, userAgent TEXT, userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE);
CREATE INDEX session_user ON session(userId);
CREATE TABLE account (id TEXT PRIMARY KEY, accountId TEXT NOT NULL, providerId TEXT NOT NULL, userId TEXT NOT NULL REFERENCES user(id) ON DELETE CASCADE, accessToken TEXT, refreshToken TEXT, idToken TEXT, accessTokenExpiresAt DATE, refreshTokenExpiresAt DATE, scope TEXT, password TEXT, createdAt DATE NOT NULL, updatedAt DATE NOT NULL);
CREATE INDEX account_user ON account(userId);
CREATE TABLE verification (id TEXT PRIMARY KEY, identifier TEXT NOT NULL, value TEXT NOT NULL, expiresAt DATE NOT NULL, createdAt DATE, updatedAt DATE);
CREATE INDEX verification_identifier ON verification(identifier);
CREATE TABLE profiles (
  user_id TEXT PRIMARY KEY, display_name TEXT NOT NULL, avatar_id TEXT NOT NULL DEFAULT 'fox',
  background_id TEXT NOT NULL DEFAULT 'charcoal', skin_id TEXT NOT NULL DEFAULT 'A',
  rating INTEGER NOT NULL DEFAULT 1200, peak_rating INTEGER NOT NULL DEFAULT 1200,
  games_count INTEGER NOT NULL DEFAULT 0, wins INTEGER NOT NULL DEFAULT 0, version INTEGER NOT NULL DEFAULT 0
);
CREATE TABLE guest_sessions (
  token_hash TEXT PRIMARY KEY, actor_ref TEXT NOT NULL, expires_at INTEGER NOT NULL
);
CREATE TABLE rooms (
  room_id TEXT PRIMARY KEY, invite_code TEXT NOT NULL UNIQUE, owner_ref TEXT NOT NULL,
  status TEXT NOT NULL, expires_at INTEGER NOT NULL, create_request_id TEXT NOT NULL,
  UNIQUE(owner_ref,create_request_id)
);
CREATE INDEX rooms_expiry ON rooms(expires_at);
CREATE TABLE games (
  id TEXT PRIMARY KEY, room_id TEXT NOT NULL, rules_version TEXT NOT NULL, mode TEXT NOT NULL,
  white_ref TEXT NOT NULL, black_ref TEXT NOT NULL, started_at INTEGER NOT NULL, ended_at INTEGER,
  outcome TEXT, reason TEXT, ply INTEGER, rating_status TEXT, public_replay TEXT
);
CREATE INDEX games_end ON games(ended_at);
CREATE TABLE seats (
  game_id TEXT NOT NULL, side TEXT NOT NULL, actor_ref TEXT NOT NULL,
  PRIMARY KEY(game_id,side), UNIQUE(game_id,actor_ref)
);
CREATE INDEX seats_actor ON seats(actor_ref,game_id);
CREATE TABLE request_limits (
  bucket_key TEXT NOT NULL, bucket INTEGER NOT NULL, count INTEGER NOT NULL,
  PRIMARY KEY(bucket_key,bucket)
);
