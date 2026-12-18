CREATE TABLE bot_profiles (
  id INTEGER PRIMARY KEY CHECK (id BETWEEN 1 AND 100),
  display_name TEXT NOT NULL UNIQUE
);

WITH RECURSIVE ids(id) AS (
  SELECT 1 UNION ALL SELECT id + 1 FROM ids WHERE id < 100
)
INSERT INTO bot_profiles (id, display_name)
SELECT id, printf('Kỳ thủ %03d · Bot', id) FROM ids;
