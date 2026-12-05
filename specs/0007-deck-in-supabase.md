# 0007. Move the food deck to Supabase

- Status: Approved
- Date: 2026-12-05
- ADRs: docs/adrs/0012-food-data-in-supabase-edited-by-admin.md

## Goal

Food and place data lives in a generated static file, so every change needs an import, a rebuild and a deploy. Move it to Supabase so the owner can add and fix it from their phone (spec 0008, next). Users must see no change.

## Scope

In scope:
- Tables `dishes`, `places`, `dish_places` and `admins`, with RLS, in one migration.
- A one-time seed migration with today's 25 dishes, 114 unique places and 116 dish-place links, generated from `data/places.curated.json`.
- The app reads the deck from the database, caches it, and keeps it the same for the whole session.
- Photo credits move into `dishes`, and `lib/foods.ts` and `lib/credits.ts` are deleted.
- The admin account (created by hand in Studio) and `scripts/import-places.ts` rewritten to write to the database as that admin.
- Updates to `agents.md`, and the ADR index.

Out of scope (spec 0008):
- Admin sign-in UI, the "Add a meal" flow, editing and hiding from the phone.
- The Storage bucket for owner photos, and calling Overpass from the app.
- Showing the price paid, ratings or notes. The columns exist but stay empty.

## Behavior

- On start, the app shows the cached deck straight away, if there is one, and fetches a fresh copy in the background.
- The fresh copy replaces the deck only while the user is on the home screen. A deck in use by a room (preferences, swipe, match, result) never changes under the user.
- First start with no cache: the home photo is a pulsing placeholder until the deck loads, and Create and Join stay disabled. If loading fails, home shows "Couldn't load the menu. Check your connection and try again." inline above Create, with "try again" as a button. A room opened from a shared link in that state shows "Loading the menu…", or the same message with a Try again button, in place of the cards.
- The deck order is `dishes.sort_order` and matches today's order. Both users get the same order.
- Hidden dishes, places and links are left out. A dish with no visible place is left out, as before (spec 0001).
- The swipe, match and locations screens look exactly as they do today: same photos, prices, tags, hours, OSM line and photo credits.
- Refresh during a room: the stored `roomId`, `roomCode` and `role` restore as today. The deck comes from the cache, so the matched dish is still found.

## Data and API

Migration `db/migrations/20261205000000_create_deck.sql`:

- `cravematch.admins(user_id uuid primary key references auth.users on delete cascade)`.
- `cravematch.is_admin()`: a `security definer` SQL function that is true when `auth.uid()` is in `admins`.
- `cravematch.dishes`:
  - Identity and display: `id text primary key` (slug, `^[a-z0-9_]+$`), `name text not null`, `emoji text not null`, `photo_url text not null default ''`.
  - Photo credit: `photo_credit jsonb`, as `{author, license, sourceUrl}` or null for the owner's own photos.
  - Pricing: `price_range text not null` (today's per-dish range, for example `40k - 70k`).
  - Housekeeping: `sort_order int not null`, `hidden boolean not null default false`, `edited boolean not null default false`, `created_at`, `updated_at`.
- `cravematch.places`:
  - Identity and location: `id uuid primary key`, `osm_id text unique` (for example `node/4378701501`, null for manual places), `name text not null`, `address text not null`, `lat`/`lng double precision not null`.
  - Details: `opening_hours text`, `tags text[] not null default '{}'`, `source text not null check (source in ('osm','overture','manual'))`.
  - Housekeeping: `hidden`, `edited`, `created_at`, `updated_at`.
- `cravematch.dish_places`:
  - Keys: `dish_id text references dishes`, `place_id uuid references places`, primary key `(dish_id, place_id)`.
  - Your meal: `price_paid_k int check (price_paid_k > 0)`, `rating smallint check (rating between 1 and 5)`, `note text`.
  - Housekeeping: `hidden`, `edited`, `created_at`, `updated_at`.
- `cravematch.get_deck()`:
  - A `stable` and `security invoker` function that returns `jsonb`: the visible dishes in `sort_order`, each with its visible places, already shaped like `FoodItem[]` plus `photoCredit`.
  - `price` is `price_paid_k` formatted as `45k` when set, or the dish's `price_range` otherwise.
  - `googleMapsUrl` is built in the client from name and address, as the import does today.
- RLS and grants:
  - `select` on the three deck tables to `anon` and `authenticated`, policy `using (true)`. Hidden rows are filtered by `get_deck()`, and hiding is not a secret.
  - `insert` and `update` to `authenticated`, with the policies `using (cravematch.is_admin())` and `with check (cravematch.is_admin())`. No `delete` grant.
  - `admins`: no grants. It is written only in Studio.
- `dish_places.sort_order` keeps each dish's place order, and the import sets it.
- `cravematch.import_deck(p_deck jsonb)`: a `security invoker` function that adds or updates dishes, OSM places (by `osm_id`) and links, skipping rows with `edited = true`. It never deletes. Through the API, only an admin passes RLS. The seed migration runs it as the schema owner. Execute is granted to `authenticated` only.
- Not added to the Realtime publication.

Seed migration `db/migrations/20261205000100_seed_deck.sql`:
- Generated by `pnpm import:places -- --from-curated --emit-seed` from `data/places.curated.json` and the cached Commons photo data, then committed. It is a single `import_deck()` call, and places are deduplicated by `osm_id`.

Client:
- `lib/deck.ts` (new):
  - `loadDeck()` calls `rpc("get_deck")` and stores the result in local storage under `cravematch-deck`.
  - `readCachedDeck()` returns that copy.
  - It also holds a `useDeck()` hook used by `use-room-session.ts` and `home-screen.tsx`.
- `FoodItem` gains `photoCredit?: PhotoCredit`. `FoodPlace` gains optional `rating`, `note` and `pricePaidK`, which stay unused until spec 0008.
- `lib/foods.ts` and `lib/credits.ts` are deleted. The swipe card and the locations screen read the credit from the dish.

Import script:
- It drops the `lib/foods.ts` and `lib/credits.ts` outputs. It keeps `data/places.raw.json` and `places.curated.json`.
- `--emit-seed` writes the seed migration.
- `--push` calls `import_deck()` after signing in with `CRAVEMATCH_ADMIN_EMAIL` and `CRAVEMATCH_ADMIN_PASSWORD` (local `.env`, never `VITE_`), then adds or updates the dishes, places and links. Rows with `edited = true` are skipped. `pnpm import:places` loads `.env`, then `.env.local`.

Ops (in `docs/deploy.md`):
1. Back up production.
2. Create the admin user in Studio and insert its id into `cravematch.admins`.
3. Run `dbmate up`.
4. Deploy the frontend.

## Acceptance criteria

- [x] After the migrations, `get_deck()` returns 25 dishes and 116 dish-place links, with the same names, order, prices, tags, hours and photo credits as today's `lib/foods.ts`. A script diffs the two before `lib/foods.ts` is deleted. (Local stack: identical.)
- [ ] Two phones create and join a room, swipe and match exactly as before, on production. (Passed locally, with a browser host and a scripted guest.)
- [x] As anon or a player, inserting or updating `dishes`, `places`, `dish_places` or `admins` is refused. As the admin user, insert and update succeed, and delete is refused.
- [x] A dish set to `hidden = true` disappears from `get_deck()`. Setting it back brings it back.
- [ ] With the network off, after one online start: the app starts and shows the deck.
- [x] A first start with no cache and no deck shows the error, and Create and Join stay disabled. Try again recovers.
- [x] The import skips rows with `edited = true` and updates the others (`--push` as the local admin).
- [ ] Changing a dish in Studio during a swipe does not change that user's deck until they are back on the home screen.
- [x] No `lib/foods.ts`, `lib/credits.ts`, admin password or service key in the repo or `dist/`.
- [x] `pnpm build` passes.

## Open questions

- None. Decided in the 2026-12-05 grilling. The admin sign-in UI moved to spec 0008, because spec A has nothing for an admin to do in the app.
