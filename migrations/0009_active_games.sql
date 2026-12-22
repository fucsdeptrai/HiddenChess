CREATE TABLE active_games (
  scope TEXT NOT NULL,
  actor_ref TEXT NOT NULL,
  room_id TEXT NOT NULL,
  game_id TEXT NOT NULL,
  deadline_ms INTEGER NOT NULL,
  PRIMARY KEY (scope, actor_ref, room_id)
);
CREATE INDEX active_games_room ON active_games(scope, room_id);
