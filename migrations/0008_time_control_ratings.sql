ALTER TABLE profiles ADD COLUMN bullet_rating INTEGER NOT NULL DEFAULT 1200;
ALTER TABLE profiles ADD COLUMN bullet_peak_rating INTEGER NOT NULL DEFAULT 1200;
ALTER TABLE profiles ADD COLUMN rapid_rating INTEGER NOT NULL DEFAULT 1200;
ALTER TABLE profiles ADD COLUMN rapid_peak_rating INTEGER NOT NULL DEFAULT 1200;
ALTER TABLE rating_events ADD COLUMN category TEXT NOT NULL DEFAULT 'blitz' CHECK (category IN ('bullet', 'blitz', 'rapid'));

UPDATE profiles
SET bullet_rating = rating, bullet_peak_rating = peak_rating,
    rapid_rating = rating, rapid_peak_rating = peak_rating
WHERE user_id GLOB 'virtual:*';
