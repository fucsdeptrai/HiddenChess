-- Grant milestones already reached while keeping all previously earned skins.
WITH milestones(skin, games) AS (
  VALUES ('B', 5), ('C', 10), ('D', 15), ('E', 20), ('F', 25)
)
INSERT OR IGNORE INTO unlocks (user_id, skin_id, unlocked_at, source_game)
SELECT user_id, skin, unixepoch() * 1000, 'migration:0006'
FROM profiles JOIN milestones ON games_count >= games;
