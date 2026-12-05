# CraveMatch

A swipe-to-match food picker for two people. Each of you swipes through Vietnamese dishes on your own phone; as soon as you both like the same one, both phones show the match, then places to eat it in Da Nang.

Live at **https://cravematch.derisselabs.com**. Installable as a PWA (Add to Home Screen).

## How it works

1. One phone creates a room and gets a 4-digit code. The other phone joins with that code.
2. The host can describe where to eat ("cheap, near the beach"), or skip.
3. Both swipe: right to like, left to skip.
4. When you both like the same food, the database records the match and pushes it to both phones within about a second.
5. Each phone can then open the list of places for that food, ranked by the host's description, with a map.

There is no login screen: each phone signs in anonymously in the background. A room holds two players; a third is turned away. Rooms are deleted when the host leaves, or after a day.

## Stack

| Part | What it uses |
| --- | --- |
| App | Vite, React 19, TypeScript, Tailwind CSS v4, `vite-plugin-pwa` |
| Backend | Self-hosted Supabase: Postgres, anonymous Auth, PostgREST, Realtime |
| Database changes | Plain SQL migrations run with [dbmate](https://github.com/amacneil/dbmate) |
| Hosting | Docker on a VPS: nginx serves the built app, Traefik handles routing and HTTPS, Cloudflare in front |

There is no server of our own. The app talks to Supabase directly, and row-level security decides what each player may read or write.

## Project layout

```
components/        screens: home, preferences, swipe, match, locations
lib/               app logic
  room-client.ts       Supabase calls: create_room, join_room, leave_room, likes, Realtime
  use-room-session.ts  session state, which screen to show, live sync + 10 s fallback poll
  foods.ts             the food list (static)
  place-ranking.ts     ranks places by the host's description (runs in the browser)
src/               entry point and global styles
db/migrations/     database schema, row-level security, RPC functions, match trigger
bootstrap/         one-time admin SQL (schema, roles, Realtime publication)
specs/             feature specs (spec-driven development)
docs/adrs/         architecture decision records
docs/deploy.md     how releases reach the VPS
.github/workflows/ CI on pull requests, deploy on merge to main
deploy/            the VPS compose file and the script the deploy runs there
ui-samples/        HTML mock-ups used as styling direction
```

## Run it locally

Requirements: Node 22, pnpm, and a Supabase project to talk to (the production API, or a local stack from the Supabase CLI).

```bash
pnpm install
cp .env.example .env.local   # set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY
pnpm dev                     # serves on 0.0.0.0:5173
```

To test with two phones, open the computer's LAN address on both, for example `http://192.168.1.20:5173`.

Only ever put the public **anon** key in `.env.local`. The `service_role` key must never reach the app.

| Command | What it does |
| --- | --- |
| `pnpm dev` | Dev server, reachable from your local network |
| `pnpm build` | Type-check and production build into `dist/` |
| `pnpm preview` | Serve the production build locally |
| `pnpm icons` | Regenerate the PWA icons |

### A local database

1. Start a local Supabase stack with `supabase start`.
2. Run `bootstrap/cravematch.sql` as `supabase_admin`, after replacing the password placeholder.
3. Apply the migrations with dbmate, using `cravematch.schema_migrations` as the history table.
4. Run `bootstrap/cravematch-realtime.sql` as `supabase_admin`.
5. Add `cravematch` to the API's exposed schemas, and turn on anonymous sign-ins.

Never use `supabase db push` or `supabase db reset` for this schema: the Supabase instance is shared with other apps.

## Deploy

Every pull request is build-checked by GitHub Actions. Merging to `main` builds the image, pushes it to GHCR and deploys it to the VPS. Migrations, rollback and settings are in [docs/deploy.md](docs/deploy.md).

## Contributing

This project uses spec-driven development:

- **New feature or behavior change:** write a spec in `specs/` first (template in [specs/README.md](specs/README.md)), get it approved, then build it.
- **Architecture decision:** record it as an ADR in `docs/adrs/` (template in [docs/adrs/README.md](docs/adrs/README.md)).
- **After a pull request is merged:** run `git checkout main && git pull`. The `post-merge` hook deletes merged local branches and their worktrees. Turn it on once per clone with `git config core.hooksPath .githooks`.

Project rules for AI agents and people alike are in [agents.md](agents.md).
