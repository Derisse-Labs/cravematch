-- bootstrap/cravematch.sql (run once as the postgres admin)
-- Source: Derisse Labs Infrastructure & Micro-App SOP, section 4.1
create schema if not exists cravematch;

-- Login role that owns the schema and runs its migrations
create role cravematch_migrator login password '<generated-password>';
-- Postgres 16+: changing an owner requires being able to SET ROLE to the new owner.
grant cravematch_migrator to postgres;
alter schema cravematch owner to cravematch_migrator;

-- Allow foreign keys to the shared Supabase users table
-- postgres is refused here on current Supabase images: run these two lines as supabase_admin
grant usage on schema auth to cravematch_migrator;
grant references on auth.users to cravematch_migrator;

-- API roles may enter the schema; table access is granted per table in migrations
grant usage on schema cravematch to anon, authenticated, service_role;

-- Objects the migrator creates give service_role access automatically.
-- FOR ROLE matters: default privileges only apply to objects created by that role.
alter default privileges for role cravematch_migrator in schema cravematch
  grant all on tables to service_role;
alter default privileges for role cravematch_migrator in schema cravematch
  grant all on sequences to service_role;
alter default privileges for role cravematch_migrator in schema cravematch
  grant all on functions to service_role;
