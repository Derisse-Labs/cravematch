-- migrate:up

-- The food deck (spec 0007, ADR 0012). Everyone reads it; only admins write it.
-- Rows are hidden, never deleted: likes and matches keep pointing at dish ids.

-- Admins are added by hand in Studio (spec 0007, "Ops"). No API grants.
create table cravematch.admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

alter table cravematch.admins enable row level security;

-- SECURITY DEFINER so it can read admins, which the API roles cannot.
create function cravematch.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from cravematch.admins a where a.user_id = auth.uid());
$$;

create function cravematch.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create table cravematch.dishes (
  id text primary key check (id ~ '^[a-z0-9_]+$'),
  name text not null check (btrim(name) <> ''),
  emoji text not null,
  photo_url text not null default '',
  -- {author, license, sourceUrl}; null for the owner's own photos.
  photo_credit jsonb,
  -- Typical price per person, e.g. '40k - 70k'. Shown when no price paid is recorded.
  price_range text not null,
  sort_order int not null,
  hidden boolean not null default false,
  -- Set when a person edits the row; the import then leaves it alone.
  edited boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table cravematch.places (
  id uuid primary key default gen_random_uuid(),
  -- e.g. 'node/4378701501'; null for places added by hand.
  osm_id text unique,
  name text not null check (btrim(name) <> ''),
  address text not null,
  lat double precision not null check (lat between -90 and 90),
  lng double precision not null check (lng between -180 and 180),
  opening_hours text,
  tags text[] not null default '{}',
  source text not null check (source in ('osm', 'overture', 'manual')),
  hidden boolean not null default false,
  edited boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- A dish served at a place, with what the owner paid and thought of it.
create table cravematch.dish_places (
  dish_id text not null references cravematch.dishes(id),
  place_id uuid not null references cravematch.places(id),
  sort_order int not null default 0,
  price_paid_k int check (price_paid_k > 0),
  rating smallint check (rating between 1 and 5),
  note text,
  hidden boolean not null default false,
  edited boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (dish_id, place_id)
);

create index dish_places_place_id_idx on cravematch.dish_places (place_id);

create trigger dishes_touch_updated_at before update on cravematch.dishes
  for each row execute function cravematch.touch_updated_at();
create trigger places_touch_updated_at before update on cravematch.places
  for each row execute function cravematch.touch_updated_at();
create trigger dish_places_touch_updated_at before update on cravematch.dish_places
  for each row execute function cravematch.touch_updated_at();

alter table cravematch.dishes enable row level security;
alter table cravematch.places enable row level security;
alter table cravematch.dish_places enable row level security;

-- Policies: the deck is public data, hidden rows included (hiding is not a secret).
create policy "anyone can read dishes" on cravematch.dishes
  for select to anon, authenticated using (true);
create policy "admins can add dishes" on cravematch.dishes
  for insert to authenticated with check (cravematch.is_admin());
create policy "admins can update dishes" on cravematch.dishes
  for update to authenticated using (cravematch.is_admin()) with check (cravematch.is_admin());

create policy "anyone can read places" on cravematch.places
  for select to anon, authenticated using (true);
create policy "admins can add places" on cravematch.places
  for insert to authenticated with check (cravematch.is_admin());
create policy "admins can update places" on cravematch.places
  for update to authenticated using (cravematch.is_admin()) with check (cravematch.is_admin());

create policy "anyone can read dish places" on cravematch.dish_places
  for select to anon, authenticated using (true);
create policy "admins can add dish places" on cravematch.dish_places
  for insert to authenticated with check (cravematch.is_admin());
create policy "admins can update dish places" on cravematch.dish_places
  for update to authenticated using (cravematch.is_admin()) with check (cravematch.is_admin());

-- Grants: no delete for anyone through the API.
grant select on cravematch.dishes, cravematch.places, cravematch.dish_places to anon, authenticated;
grant insert, update on cravematch.dishes, cravematch.places, cravematch.dish_places to authenticated;

-- get_deck(): the visible deck in swipe order, shaped like the app's FoodItem[].
-- A dish with no visible place is left out (spec 0001).
create function cravematch.get_deck()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(jsonb_agg(dish order by dish_order), '[]'::jsonb)
  from (
    select
      d.sort_order as dish_order,
      jsonb_strip_nulls(jsonb_build_object(
        'id', d.id,
        'name', d.name,
        'emoji', d.emoji,
        'image', d.photo_url,
        'photoCredit', d.photo_credit,
        'places', (
          select jsonb_agg(
            jsonb_strip_nulls(jsonb_build_object(
              'name', p.name,
              'address', p.address,
              'lat', p.lat,
              'lng', p.lng,
              'price', case when dp.price_paid_k is not null then dp.price_paid_k || 'k' else d.price_range end,
              'pricePaidK', dp.price_paid_k,
              'rating', dp.rating,
              'note', dp.note,
              'tags', case when cardinality(p.tags) > 0 then to_jsonb(p.tags) end,
              'openingHours', p.opening_hours,
              'source', p.source
            ))
            order by dp.sort_order, p.name
          )
          from cravematch.dish_places dp
          join cravematch.places p on p.id = dp.place_id
          where dp.dish_id = d.id and not dp.hidden and not p.hidden
        )
      )) as dish
    from cravematch.dishes d
    where not d.hidden
  ) visible
  where dish ? 'places';
$$;

-- import_deck(): add or update dishes, OSM places and their links from the import
-- script (spec 0007). Rows with edited = true are left as they are. Never deletes.
-- SECURITY INVOKER: through the API only an admin passes the RLS checks above; the
-- seed migration runs it as the schema owner.
create function cravematch.import_deck(p_deck jsonb)
returns int
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_dish jsonb;
  v_place jsonb;
  v_place_id uuid;
  v_position int;
  v_links int := 0;
begin
  for v_dish in select value from jsonb_array_elements(p_deck) loop
    insert into cravematch.dishes as d (id, name, emoji, photo_url, photo_credit, price_range, sort_order)
    values (
      v_dish->>'id',
      v_dish->>'name',
      v_dish->>'emoji',
      coalesce(v_dish->>'photoUrl', ''),
      v_dish->'photoCredit',
      v_dish->>'priceRange',
      (v_dish->>'sortOrder')::int
    )
    on conflict (id) do update set
      name = excluded.name,
      emoji = excluded.emoji,
      photo_url = excluded.photo_url,
      photo_credit = excluded.photo_credit,
      price_range = excluded.price_range,
      sort_order = excluded.sort_order
    where not d.edited;

    v_position := 0;
    for v_place in select value from jsonb_array_elements(v_dish->'places') loop
      if coalesce(v_place->>'osmId', '') = '' then
        raise exception 'Imported place % has no osmId.', v_place->>'name';
      end if;

      insert into cravematch.places as p (osm_id, name, address, lat, lng, opening_hours, tags, source)
      values (
        v_place->>'osmId',
        v_place->>'name',
        v_place->>'address',
        (v_place->>'lat')::double precision,
        (v_place->>'lng')::double precision,
        v_place->>'openingHours',
        coalesce(array(select jsonb_array_elements_text(v_place->'tags')), '{}'),
        v_place->>'source'
      )
      on conflict (osm_id) do update set
        name = excluded.name,
        address = excluded.address,
        lat = excluded.lat,
        lng = excluded.lng,
        opening_hours = excluded.opening_hours,
        tags = excluded.tags,
        source = excluded.source
      where not p.edited;

      select id into v_place_id from cravematch.places where osm_id = v_place->>'osmId';

      insert into cravematch.dish_places as dp (dish_id, place_id, sort_order)
      values (v_dish->>'id', v_place_id, v_position)
      on conflict (dish_id, place_id) do update set sort_order = excluded.sort_order
      where not dp.edited;

      v_position := v_position + 1;
      v_links := v_links + 1;
    end loop;
  end loop;

  return v_links;
end;
$$;

revoke execute on function cravematch.is_admin(), cravematch.get_deck(), cravematch.import_deck(jsonb) from public;
grant execute on function cravematch.is_admin() to anon, authenticated;
grant execute on function cravematch.get_deck() to anon, authenticated;
grant execute on function cravematch.import_deck(jsonb) to authenticated;

-- migrate:down

drop function if exists cravematch.import_deck(jsonb);
drop function if exists cravematch.get_deck();
drop table if exists cravematch.dish_places;
drop table if exists cravematch.places;
drop table if exists cravematch.dishes;
drop function if exists cravematch.touch_updated_at();
drop function if exists cravematch.is_admin();
drop table if exists cravematch.admins;
