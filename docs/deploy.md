# Deploying CraveMatch

The app runs on the VPS as one container, `cravematch-web`, defined in `~/docker/cravematch/docker-compose.yml` (copy in the repo: `deploy/docker-compose.vps.yml`). Traefik finds it through its labels and serves it at https://cravematch.derisselabs.com. Why it works this way: ADR 0013.

`<user>@<vps-host>` below is the server's SSH login; the address is intentionally not in this public repo (the maintainer's `vps` shell alias holds it).

## How a change ships

1. **Pull request:** the `CI` workflow runs `pnpm build` and builds the Docker image (not pushed). Both checks must pass to merge.
2. **Merge to `main`:** the `Deploy` workflow
   - builds the image with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the repo Variables and pushes `ghcr.io/derisse-labs/cravematch:<sha>` (and `:latest`);
   - pipes `deploy/vps-deploy.sh` to the VPS over SSH: it writes `IMAGE_TAG=<sha>` to `~/docker/cravematch/.env`, pulls, and restarts. If the container is not healthy within 120 seconds, it puts the previous tag back and the job fails;
   - after a good deploy, deletes all but the 3 newest image versions in GHCR (the VPS keeps the same 3).
3. Installed phones get the new version through the service worker the next time they open the app.

Watch a run: `gh run watch`. Deploy again without a new commit: `gh workflow run Deploy`.

## 1. Migrate the database (only if the pull request adds a migration)

Always before merging, so the new app finds the tables it expects: merging deploys. The password is `CRAVEMATCH_MIGRATOR_PASSWORD` in the repo's gitignored `.env`; never commit it. Use `status` instead of `up` to see what is pending.

```bash
# on your machine, on the pull request's branch: copy its migrations to the VPS
git archive HEAD db | ssh <user>@<vps-host> 'rm -rf /tmp/cm && mkdir /tmp/cm && tar -x -C /tmp/cm'

# on the VPS: back up, then migrate
docker exec supabase-db pg_dump -U supabase_admin -Fc postgres > ~/backups/postgres-$(date +%Y%m%d-%H%M%S).dump
docker run --rm --network supabase_default \
  -v /tmp/cm/db:/db \
  -e DATABASE_URL='postgres://cravematch_migrator:<password>@supabase-db:5432/postgres?sslmode=disable' \
  -e DBMATE_MIGRATIONS_TABLE=cravematch.schema_migrations \
  amacneil/dbmate --migrations-dir /db/migrations --no-dump-schema up
```

### First deploy of the deck in Supabase (spec 0007), once

1. Create the admin user in Studio (Authentication → Add user, email and password, auto-confirm).
2. In the SQL editor, after the migration: `insert into cravematch.admins (user_id) select id from auth.users where email = '<admin email>';`
3. Put `CRAVEMATCH_ADMIN_EMAIL` and `CRAVEMATCH_ADMIN_PASSWORD` in the repo's gitignored `.env` (never with a `VITE_` prefix) for `pnpm import:places -- --push`.

Use the Docker Hub image `amacneil/dbmate`: a stale ghcr.io login in `~/.docker/config.json` on the VPS makes plain ghcr.io pulls fail with `denied`. A new table that needs Realtime also needs an admin step: add it to `bootstrap/cravematch-realtime.sql` and run that as `supabase_admin`.

## Everyday tasks

| Task | How |
| --- | --- |
| Change the API URL or anon key | `gh variable set VITE_SUPABASE_URL` (or `VITE_SUPABASE_ANON_KEY`), then `gh workflow run Deploy` |
| Roll back | On the VPS, in `~/docker/cravematch`: set `IMAGE_TAG=<older sha>` in `.env` (one of the 3 kept: `docker images ghcr.io/derisse-labs/cravematch`), then `docker compose up -d`. The next merge deploys forward again. |
| See the logs | On the VPS: `docker compose logs -f` |
| Check health | On the VPS: `docker compose ps` |

A redeploy never rolls back a migration: fix a bad one with a new forward migration, or restore the dump from step 1.

## Settings this relies on

| Where | Name | What |
| --- | --- | --- |
| Repo Variables | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY` | Public build values, baked into the app |
| Environment `production` secrets | `VPS_HOST`, `VPS_USER`, `VPS_PORT` (if not 22) | SSH login for the deploy |
| Environment `production` secrets | `VPS_SSH_KEY`, `VPS_KNOWN_HOSTS` | The deploy key (its public half is in `~/.ssh/authorized_keys` on the VPS) and the VPS host key |
| GHCR package settings | Manage Actions access | The repo needs the Admin role there for the prune step |
