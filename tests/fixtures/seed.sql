-- Chỉ nạp vào D1 local để diễn tập sao lưu và đối soát.
INSERT INTO profiles(user_id,display_name,rating,peak_rating,games_count,wins)
VALUES ('test:backup','Hồ sơ thử khôi phục',1232,1248,11,3)
ON CONFLICT(user_id) DO NOTHING;
