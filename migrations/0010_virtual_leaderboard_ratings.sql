-- Spread the existing virtual opponents around the middle of the Elo range.
-- Keep deterministic ratings so the leaderboard and matchmaking agree.
WITH virtual_profiles AS (
  SELECT user_id, CAST(substr(user_id, 9) AS INTEGER) AS id
  FROM profiles
  WHERE user_id GLOB 'virtual:[0-9][0-9][0-9]'
    AND user_id BETWEEN 'virtual:001' AND 'virtual:200'
),
positions AS (
  SELECT user_id, id, (100.5 - id) / 99.5 AS position
  FROM virtual_profiles
),
base_ratings AS (
  SELECT user_id, id, 1 - position * position AS spread, CAST(round(
    1100 + 540 * position + 360 * position * position * position
    + 90 * (1 - position * position)
    + ((31 * id * id + 17 * id) % 49 - 24) * (1 - 0.75 * position * position)
  ) AS INTEGER) AS elo
  FROM positions
),
new_ratings AS (
  SELECT user_id,
    CASE id WHEN 1 THEN 2000 WHEN 200 THEN 200 ELSE max(201, min(1999, elo)) END AS blitz,
    max(200, min(2000, elo - 7 + CAST(round(
      ((19 * id * id + 43 * id) % 123 - 61) * (0.3 + 0.7 * spread)
    ) AS INTEGER))) AS bullet,
    max(200, min(2000, elo - 12 + CAST(round(
      ((47 * id * id + 29 * id) % 131 - 65) * (0.3 + 0.7 * spread)
    ) AS INTEGER))) AS rapid,
    (53 * id + 11) % 72 AS peak_gain
  FROM base_ratings
)
UPDATE profiles
SET rating = new_ratings.blitz,
    peak_rating = new_ratings.blitz + new_ratings.peak_gain,
    bullet_rating = new_ratings.bullet,
    bullet_peak_rating = new_ratings.bullet + new_ratings.peak_gain,
    rapid_rating = new_ratings.rapid,
    rapid_peak_rating = new_ratings.rapid + new_ratings.peak_gain
FROM new_ratings
WHERE profiles.user_id = new_ratings.user_id;
