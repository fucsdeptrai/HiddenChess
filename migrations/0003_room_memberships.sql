CREATE TABLE room_memberships (
  actor_ref TEXT NOT NULL,
  room_id TEXT NOT NULL REFERENCES rooms(room_id),
  PRIMARY KEY(actor_ref,room_id)
);
