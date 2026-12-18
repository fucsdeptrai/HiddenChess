CREATE TABLE ranked_locks (
  user_id TEXT PRIMARY KEY, game_id TEXT NOT NULL, acquired_at INTEGER NOT NULL
);
CREATE TABLE settlements (game_id TEXT PRIMARY KEY, result_digest TEXT NOT NULL, applied_at INTEGER NOT NULL);
CREATE TABLE rating_events (
  game_id TEXT NOT NULL, user_id TEXT NOT NULL, before_rating INTEGER NOT NULL,
  delta INTEGER NOT NULL, after_rating INTEGER NOT NULL, PRIMARY KEY(game_id,user_id)
);
CREATE INDEX rating_events_user ON rating_events(user_id,game_id);
CREATE TABLE unlocks (
  user_id TEXT NOT NULL, skin_id TEXT NOT NULL, unlocked_at INTEGER NOT NULL,
  source_game TEXT NOT NULL, PRIMARY KEY(user_id,skin_id)
);
