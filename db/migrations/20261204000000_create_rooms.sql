-- migrate:up

-- Players sign in with Supabase anonymous sign-ins, so every player has an
-- auth.users row and RLS can use auth.uid().

create table cravematch.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique check (code ~ '^[0-9]{4}$'),
  host_id uuid not null references auth.users(id) on delete cascade,
  place_prompt text not null default '',
  preferences_ready boolean not null default false,
  matched_food_id text,
  created_at timestamptz not null default now()
);

create table cravematch.room_members (
  room_id uuid not null references cravematch.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null check (role in ('A', 'B')),
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id),
  unique (room_id, role)
);

create table cravematch.likes (
  room_id uuid not null,
  user_id uuid not null default auth.uid(),
  food_id text not null,
  created_at timestamptz not null default now(),
  primary key (room_id, user_id, food_id),
  foreign key (room_id, user_id)
    references cravematch.room_members(room_id, user_id) on delete cascade
);

alter table cravematch.rooms enable row level security;
alter table cravematch.room_members enable row level security;
alter table cravematch.likes enable row level security;

-- Membership check used by the policies. SECURITY DEFINER so the policy on
-- room_members does not recurse into itself.
create function cravematch.is_member(p_room_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from cravematch.room_members m
    where m.room_id = p_room_id and m.user_id = auth.uid()
  );
$$;

-- Policies
create policy "members can read their room" on cravematch.rooms
  for select to authenticated using (cravematch.is_member(id));
create policy "host can update their room" on cravematch.rooms
  for update to authenticated
  using (host_id = auth.uid()) with check (host_id = auth.uid());

create policy "members can read room members" on cravematch.room_members
  for select to authenticated using (cravematch.is_member(room_id));

create policy "members can read likes" on cravematch.likes
  for select to authenticated using (cravematch.is_member(room_id));
create policy "members can add their own likes" on cravematch.likes
  for insert to authenticated
  with check (user_id = auth.uid() and cravematch.is_member(room_id));

-- Grants: minimum privileges. Rooms and members are only written through the
-- functions below; the host may only change the preference columns.
grant select on cravematch.rooms to authenticated;
grant update (place_prompt, preferences_ready) on cravematch.rooms to authenticated;
grant select on cravematch.room_members to authenticated;
grant select, insert on cravematch.likes to authenticated;

-- Match: when both players like the same food, the first one wins.
create function cravematch.sync_match()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  -- Lock the room so two simultaneous likes of the same food cannot miss each other.
  perform 1 from cravematch.rooms where id = new.room_id for update;

  update cravematch.rooms r
  set matched_food_id = new.food_id
  where r.id = new.room_id
    and r.matched_food_id is null
    and exists (
      select 1 from cravematch.likes l
      where l.room_id = new.room_id
        and l.food_id = new.food_id
        and l.user_id <> new.user_id
    );

  return new;
end;
$$;

create trigger likes_sync_match
  after insert on cravematch.likes
  for each row execute function cravematch.sync_match();

-- create_room(): caller becomes player A. Also deletes rooms older than a day.
create function cravematch.create_room()
returns cravematch.rooms
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_uid uuid := auth.uid();
  v_room cravematch.rooms;
  v_attempt int := 0;
begin
  if v_uid is null then
    raise exception 'Not signed in.' using errcode = '28000';
  end if;

  delete from cravematch.rooms where created_at < now() - interval '1 day';

  loop
    v_attempt := v_attempt + 1;
    begin
      insert into cravematch.rooms (code, host_id)
      values ((1000 + floor(random() * 9000))::int::text, v_uid)
      returning * into v_room;
      exit;
    exception when unique_violation then
      if v_attempt >= 50 then
        raise exception 'No free room code, try again later.';
      end if;
    end;
  end loop;

  insert into cravematch.room_members (room_id, user_id, role)
  values (v_room.id, v_uid, 'A');

  return v_room;
end;
$$;

-- join_room(code): caller becomes player B. Rejoining a room you are already in is a no-op.
create function cravematch.join_room(p_code text)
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

-- leave_room(room_id): player A closes the room; player B leaves and their likes go with them.
create function cravematch.leave_room(p_room_id uuid)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_role text;
begin
  select role into v_role from cravematch.room_members
  where room_id = p_room_id and user_id = auth.uid();

  if v_role is null then
    return;
  elsif v_role = 'A' then
    delete from cravematch.rooms where id = p_room_id;
  else
    delete from cravematch.room_members
    where room_id = p_room_id and user_id = auth.uid();
    update cravematch.rooms set matched_food_id = null where id = p_room_id;
  end if;
end;
$$;

revoke execute on function
  cravematch.is_member(uuid),
  cravematch.sync_match(),
  cravematch.create_room(),
  cravematch.join_room(text),
  cravematch.leave_room(uuid)
from public, anon;

grant execute on function
  cravematch.is_member(uuid),
  cravematch.create_room(),
  cravematch.join_room(text),
  cravematch.leave_room(uuid)
to authenticated;

-- migrate:down

drop function if exists cravematch.leave_room(uuid);
drop function if exists cravematch.join_room(text);
drop function if exists cravematch.create_room();
drop table if exists cravematch.likes;
drop function if exists cravematch.sync_match();
drop table if exists cravematch.room_members;
drop table if exists cravematch.rooms;
drop function if exists cravematch.is_member(uuid);
