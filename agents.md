# Agents Notes

## Goal
- `CraveMatch`: a mobile-first "Tinder for Vietnamese food" PWA for two people.
- Two phones join the same room code, swipe foods, and both see a match when they like the same one.
- Live at https://cravematch.derisselabs.com, against the self-hosted Supabase at https://api.derisselabs.com.

## Workflow: spec-driven development
- Every feature or behavior change starts as a spec in `specs/` (template in `specs/README.md`). Implement only approved specs.
- Record architecture decisions as ADRs in `docs/adrs/` (template in `docs/adrs/README.md`). Never rewrite an accepted ADR; supersede it with a new one.
- Keep specs and code in agreement: update the spec status in the change that ships it.
- If a request has no spec yet, write the spec first and ask for approval before coding.

## One branch and worktree per change (every agent, every time)
- Never commit on `main`. Each approved spec, and each fix, gets its own branch in its own worktree, started from the latest `main`:
  - `git fetch origin && git worktree add ../cravematch-<slug> -b <branch> origin/main`, then work only inside that folder.
  - Branch names: `spec/NNNN-short-title` for a spec, `fix/short-title` for a fix, `chore/short-title` or `docs/short-title` for the rest.
- One spec per branch. Do not mix unrelated changes into it.
- Leave the main checkout's own branch and uncommitted files alone: that is what the worktree is for.

## Shipping a change (every agent, every time)
- When a change is done and `pnpm build` passes, set the spec status to `Implemented`, commit it, push the branch and open a pull request (`gh pr create`, linking the spec) without asking first. Report the PR link.
- Never merge the pull request, deploy, or run a migration on production without the user's go-ahead. Merging to `main` deploys (ADR 0013).
- Once it is merged, follow "After a merge to main" below from the main checkout, not from the worktree.

## After a merge to main (every agent, every time)
- Once a pull request is merged to `main`, go to the main checkout (`cd` out of the worktree: a worktree cannot remove itself) and run `git checkout main && git pull`. The `post-merge` hook in `.githooks/` then deletes the local branches whose work is in `main` and removes their worktrees.
- Merging on GitHub (or with `gh pr merge`) does not run local hooks: the pull above is what triggers the cleanup.
- Check the hook is on: `git config core.hooksPath` must print `.githooks`. If it does not, run `git config core.hooksPath .githooks`, or run `.githooks/post-merge` by hand while on `main`.
- The hook never deletes a branch with no commits of its own, an unmerged branch, or a worktree with uncommitted files: it prints what it kept. Report kept items to the user; do not force-delete them.
- Remote branches are not touched.

## Hard Constraints
- Vite + React + TypeScript PWA (`vite-plugin-pwa`), Tailwind v4. No Next.js, no server of our own.
- Single page only. No route-based UI flow; the screen is chosen by `step` in `lib/use-room-session.ts`.
- Rooms live in self-hosted Supabase (schema `cravematch`); users sign in anonymously.
- Food data lives in Supabase (tables `dishes`, `places`, `dish_places`); only admins write it (ADR 0012). Only free, storable sources: OpenStreetMap, Wikimedia Commons, the owner's own photos and notes. Never Google Places, Yelp or TripAdvisor data.
- Sync with Supabase Realtime, with a 10-second poll as fallback.
- Never put the `service_role` key, or any other secret, in the app or the repo. The anon key is public by design.
- Keep the app fast and simple.

## Architecture
- `index.html` + `src/main.tsx` mount the client app; global styles in `src/index.css`.
- UI lives in `components/` (screens: home, preferences, swipe, match, locations).
- Logic and business rules live in `lib/`.
- `lib/supabase.ts` creates the client (schema `cravematch`) and the anonymous session.
- `lib/room-client.ts` talks to Supabase: RPCs `create_room`, `join_room`, `leave_room`; tables `rooms`, `room_members`, `likes`; the Realtime subscription.
- `lib/use-room-session.ts` holds the session state, screen steps, Realtime refetch and the fallback poll.
- `lib/deck.ts` loads the deck (`get_deck()`), caches it in local storage, and swaps in a fresh copy only on the home screen.
- `scripts/import-places.ts` (dev only) finds OSM places per dish and sends them to the database with `--push` as an admin.
- Place ranking (`lib/place-ranking.ts`) and the map embed (`lib/place-map.ts`) run in the browser.
- Explainer with diagrams: "CraveMatch: how it works" (Claude doc).

## Database
- Schema, RLS, functions and the match trigger: `db/migrations/` (dbmate, history table `cravematch.schema_migrations`).
- Admin steps, run once as `supabase_admin`: `bootstrap/cravematch.sql` (schema, migrator role, grants), `bootstrap/cravematch-realtime.sql` (Realtime publication, after the migration).
- Matches are decided only in the database (trigger `sync_match`); clients never write `matched_food_id`.
- Rooms and members are written only through the RPCs; clients may insert likes and the host may update `place_prompt`, `preferences_ready`.
- The deck is read by everyone and written only by users in `cravematch.admins` (email + password account, added by hand in Studio). Rows are hidden, never deleted; the import skips rows with `edited = true`.
- Migrations are forward-only. Back up production before running one.

## Behavior Rules
- Call the people using the app "users" (host and guest), not "players". "Player" stays only in code names.
- The user who creates a room is the host (role A); the one who joins is the guest (role B).
- A third user is rejected ("Room is full."); an unknown code is rejected ("Room not found.").
- Room codes are 4 digits. Input is trimmed and uppercased, and a leading `FOOD` is stripped.
- The host sets an optional place prompt on Preferences; the guest goes straight to Swipe.
- Swiping right likes. Swiping left skips. Keep buttons visible even with gestures enabled.
- When both users like the same food, both devices switch to the match screen. The first match wins.
- The result (locations) screen transition is local to each device.
- Refresh restores `roomId`, `roomCode` and `role` from local storage.
- Host leaving deletes the room; the guest is sent home ("Room expired. Create a new room.").
- Guest leaving deletes the guest's likes and clears the match.
- Rooms older than a day are deleted when anyone creates a room.

## UI References
- Use `ui-samples/swipe-screen.html` for swipe-screen styling direction.
- Use `ui-samples/match-screen.html` for match-screen styling direction.
- Use `ui-samples/locations-screen.html` for locations-screen styling direction.
- Treat samples as inspiration, not exact structure.

## Local Development
- Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (local stack or https://api.derisselabs.com).
- `pnpm dev` binds to `0.0.0.0`: open the machine's LAN IP on both phones.
- `pnpm build` type-checks and builds.
- For schema work, use the local Supabase stack (`supabase start`), then run the bootstrap SQL and `dbmate up` against it. Never `supabase db push` or `db reset`.

## Deployment
- Full steps and commands: `docs/deploy.md`. Why: ADR 0013.
- Merging to `main` deploys: GitHub Actions builds the image, pushes `ghcr.io/derisse-labs/cravematch:<sha>`, and deploys it to the VPS (`~/docker/cravematch`). GHCR keeps the 3 newest builds.
- Every pull request must pass the `CI` checks (`pnpm build` and the Docker build).
- `VITE_*` values are GitHub repo Variables, baked in at build time. Never put a secret in a `VITE_*` value.
- Run migrations by hand before merging a pull request that needs them.
- Rollback: set `IMAGE_TAG` to an older kept sha in the VPS `.env`, then `docker compose up -d`.
