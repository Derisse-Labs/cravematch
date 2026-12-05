-- migrate:up

-- Spec 0010: the full-room error says "Room is full." instead of "Room already has two players.".
-- Same signature, body, errcode and grants (create or replace keeps grants); only the message changes.
create or replace function cravematch.join_room(p_code text)
returns cravematch.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_room cravematch.rooms;
begin
  if v_uid is null then
    raise exception 'Not signed in.' using errcode = '28000';
  end if;

  select * into v_room from cravematch.rooms where code = p_code for update;
  if not found then
    raise exception 'Room not found.' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from cravematch.room_members
    where room_id = v_room.id and user_id = v_uid
  ) then
    return v_room;
  end if;

  if exists (
    select 1 from cravematch.room_members
    where room_id = v_room.id and role = 'B'
  ) then
    raise exception 'Room is full.' using errcode = 'P0001';
  end if;

  insert into cravematch.room_members (room_id, user_id, role)
  values (v_room.id, v_uid, 'B');

  return v_room;
end;
$$;

-- migrate:down

create or replace function cravematch.join_room(p_code text)
returns cravematch.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_room cravematch.rooms;
begin
  if v_uid is null then
    raise exception 'Not signed in.' using errcode = '28000';
  end if;

  select * into v_room from cravematch.rooms where code = p_code for update;
  if not found then
    raise exception 'Room not found.' using errcode = 'P0002';
  end if;

  if exists (
    select 1 from cravematch.room_members
    where room_id = v_room.id and user_id = v_uid
  ) then
    return v_room;
  end if;

  if exists (
    select 1 from cravematch.room_members
    where room_id = v_room.id and role = 'B'
  ) then
    raise exception 'Room already has two players.' using errcode = 'P0001';
  end if;

  insert into cravematch.room_members (room_id, user_id, role)
  values (v_room.id, v_uid, 'B');

  return v_room;
end;
$$;
