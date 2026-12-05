# 0007. dbmate for database migrations

- Status: Accepted
- Date: 2026-12-04

## Context

The Supabase instance is shared by several apps (ADR 0003). `supabase db push` keeps one migration history for the whole database, so each app's repo would see the other apps' migrations as unknown, and `supabase db reset` would wipe every app.

## Decision

- Migrations are plain SQL files in `db/migrations/`, with `-- migrate:up` and `-- migrate:down` sections, applied with dbmate.
- The history table is `cravematch.schema_migrations`, inside the app's own schema (`DBMATE_MIGRATIONS_TABLE`, always schema-qualified).
- dbmate connects as `cravematch_migrator`, which can only change its own schema.
- On the VPS, dbmate runs from the Docker Hub image `amacneil/dbmate` on the `supabase_default` network; pulls from ghcr.io are denied there.
- Production is backed up before every migration, and migrations are forward-only.

## Options considered

- Supabase CLI migrations: one shared history, and reset commands that affect every app.
- An ORM's migration tool: adds a dependency and a language layer to an app that has no server code.
- Hand-run SQL with no history: no record of what is applied where.

## Consequences

- Each app's history travels with its schema, including when it is moved out with `pg_dump -n`.
- Steps that need admin rights (publication, `auth` grants) stay outside migrations, in `bootstrap/`.
- Exact commands are in `docs/deploy.md`.
