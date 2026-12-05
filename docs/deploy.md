# Deploying CraveMatch

The app runs on the VPS as one container, `cravematch-web`, defined in `~/docker/cravematch/docker-compose.yml`. Traefik finds it through its labels and serves it at https://cravematch.derisselabs.com. There is no CI yet: deploys are done by hand.

`<user>@<vps-host>` below is the server's SSH login; the address is intentionally not in this public repo (the maintainer's `vps` shell alias holds it).

## 1. Pack the code (on your machine)

`git archive` packs committed code only: commit first, or your changes are left out.

```bash
SHA=$(git rev-parse --short HEAD)
git archive --format=tar.gz -o cravematch-$SHA.tar.gz HEAD
scp cravematch-$SHA.tar.gz <user>@<vps-host>:docker/cravematch/releases/
```

## 2. Migrate the database (only if the release adds a migration)

Always before step 3, so the new app finds the tables it expects. The password is `CRAVEMATCH_MIGRATOR_PASSWORD` in the repo's gitignored `.env`; never commit it. Use `status` instead of `up` to see what is pending.

```bash
# on the VPS: take only the migrations out of the new release
cd ~/docker/cravematch
rm -rf /tmp/cm && mkdir /tmp/cm && tar -xzf releases/cravematch-<sha>.tar.gz -C /tmp/cm db

# back up, then migrate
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

Use the Docker Hub image `amacneil/dbmate`: pulls from ghcr.io are denied on the VPS. A new table that needs Realtime also needs an admin step: add it to `bootstrap/cravematch-realtime.sql` and run that as `supabase_admin`.

## 3. Build and go live (on the VPS)

```bash
cd ~/docker/cravematch
./deploy.sh releases/cravematch-<sha>.tar.gz
```

`deploy.sh`:

1. Unpacks the tarball into `src/`, keeping the previous code as `src.old/`.
2. Takes the image tag from the file name and writes it to `.env` as `IMAGE_TAG`.
3. Runs `docker compose build`: node builds the app with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from `.env`, then nginx serves the files.
4. Tags the image `cravematch-web:<sha>` and `latest`, and runs `docker compose up -d`.
5. Prints `docker compose ps`: the container should turn `healthy` within about 30 seconds.

Installed phones get the new version through the service worker the next time they open the app.

## Everyday tasks (on the VPS, in `~/docker/cravematch`)

| Task | Command |
| --- | --- |
| Rebuild after changing `.env` (API URL or key) | `./deploy.sh` |
| Roll back to an earlier release | `./deploy.sh releases/cravematch-<old-sha>.tar.gz` |
| See the logs | `docker compose logs -f` |
| Check health | `docker compose ps` |

A redeploy never rolls back a migration: fix a bad one with a new forward migration, or restore the dump from step 2.
