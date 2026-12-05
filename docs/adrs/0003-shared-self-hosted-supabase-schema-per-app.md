# 0003. The shared self-hosted Supabase, with its own schema

- Status: Accepted
- Date: 2026-12-04

## Context

Derisse Labs runs one self-hosted Supabase on its VPS for all its small apps. Its SOP ("Derisse Labs: Infrastructure & Micro-App SOP") gives each app its own Postgres schema, owned by an app-specific role, so that apps cannot touch each other's data and an app can later be moved out on its own.

## Decision

- CraveMatch keeps its tables in the schema `cravematch` on the shared instance.
- The role `cravematch_migrator` owns the schema and runs its migrations; it has no rights over other schemas.
- One-time admin steps live in `bootstrap/` and are run as `supabase_admin`: `cravematch.sql` (schema, role, grants) and `cravematch-realtime.sql` (Realtime publication).
- `cravematch` is added to the API's exposed schemas (`PGRST_DB_SCHEMAS`); the app's client selects that schema.

## Options considered

- Supabase Cloud: a monthly cost per project, and the instance already exists.
- Tables in `public`: mixes apps, and one migration could break another app.
- A separate Supabase per app: more containers and upkeep on one VPS.

## Consequences

- Postgres 16 and later need `grant cravematch_migrator to postgres` before the schema's owner can be changed; current Supabase images refuse `postgres` on the `auth` grants, so those run as `supabase_admin`. Both are noted in the bootstrap file and in the SOP.
- `auth.users` is shared: a person's anonymous account exists in the same table as every other app's users.
- The app can be moved out later with `pg_dump -n cravematch`, because no foreign key leaves the schema except to `auth.users`.
