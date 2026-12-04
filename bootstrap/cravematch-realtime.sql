-- bootstrap/cravematch-realtime.sql
-- Run once as supabase_admin AFTER migration 20261204000000_create_rooms.sql.
-- Adding a table to a publication needs ownership of both the publication and
-- the table; the migrator owns only the tables, so this is an admin step.
alter publication supabase_realtime
  add table cravematch.rooms, cravematch.room_members, cravematch.likes;
