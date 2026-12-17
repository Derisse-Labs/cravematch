# Architecture Decision Records

One file per decision that is hard to reverse or that a future reader would ask "why?" about: stack, hosting, data model, auth, sync, security.

- Name: `NNNN-short-title.md`, numbered in order (`0001-use-vite-instead-of-nextjs.md`).
- Never rewrite an accepted ADR. To change a decision, write a new ADR and set the old one's status to `Superseded by NNNN`.
- Link the ADRs a spec relies on from that spec.

## Index

| ADR | Decision | Status |
| --- | --- | --- |
| [0001](0001-spec-driven-development.md) | Spec-driven development, with ADRs for decisions | Accepted |
| [0002](0002-vite-react-pwa-instead-of-nextjs.md) | A Vite + React PWA instead of Next.js | Accepted |
| [0003](0003-shared-self-hosted-supabase-schema-per-app.md) | The shared self-hosted Supabase, with its own schema | Accepted |
| [0004](0004-anonymous-sign-in-for-players.md) | Players sign in anonymously | Accepted |
| [0005](0005-room-rules-enforced-in-the-database.md) | Room rules and the match are enforced in the database | Accepted |
| [0006](0006-realtime-with-refetch-and-polling-fallback.md) | Live updates through Realtime, with refetch and a polling fallback | Accepted |
| [0007](0007-dbmate-migrations.md) | dbmate for database migrations | Accepted |
| [0008](0008-separate-api-hostname-and-cloudflare-access-for-studio.md) | A separate API hostname; Studio behind Cloudflare Access only | Superseded by 0014 |
| [0009](0009-docker-nginx-traefik-manual-deploys.md) | nginx in Docker behind Traefik, deployed by hand | Superseded by 0013 |
| [0010](0010-post-merge-branch-cleanup.md) | Clean up merged branches and worktrees with a post-merge hook | Accepted |
| [0011](0011-static-open-data-import.md) | Food and place data imported offline from open sources | Superseded by 0012 |
| [0012](0012-food-data-in-supabase-edited-by-admin.md) | Food and place data in Supabase, edited by an admin | Accepted |
| [0013](0013-ci-cd-ghcr-vps.md) | CI on every PR; merges to main deployed from GHCR by GitHub Actions | Accepted |
| [0014](0014-api-hostname-serves-app-paths-only.md) | The API hostname serves app paths only; Studio behind Cloudflare Access | Accepted |

Add a row here with every new ADR.

## Template

```markdown
# NNNN. Title

- Status: Proposed | Accepted | Superseded by NNNN | Deprecated
- Date: YYYY-MM-DD

## Context

What forces the decision: the problem, the constraints, what we know.

## Decision

What we will do, stated plainly.

## Options considered

- Option A: why not
- Option B: why not

## Consequences

What becomes easier, what becomes harder, what we must now do.
```
