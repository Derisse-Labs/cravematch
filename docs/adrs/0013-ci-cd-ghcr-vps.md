# 0013. CI on every PR; merges to main deployed from GHCR by GitHub Actions

- Status: Accepted
- Date: 2026-12-05
- Supersedes: 0009

## Context

Deploys were manual (ADR 0009): pack a tarball on a Mac, copy it to the VPS, build the image there. Nothing checked that a pull request builds before it was merged, and a deploy needed someone with SSH access and the right steps in mind. Several agents now open and merge pull requests.

## Decision

- **Every pull request** runs `.github/workflows/ci.yml`: `pnpm build` (type check + Vite build) and a Docker image build that is not pushed. Both are required checks on `main`.
- **Every push to `main`** runs `.github/workflows/deploy.yml`:
  1. Builds the image once, with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from GitHub repo Variables (public values), and pushes it to `ghcr.io/derisse-labs/cravematch:<full sha>` and `:latest`.
  2. Connects to the VPS over SSH with a dedicated deploy key (secrets in the `production` environment) and pipes in `deploy/vps-deploy.sh`, which sets `IMAGE_TAG=<sha>` in `~/docker/cravematch/.env`, pulls, and restarts the container. If it is not healthy within 120 seconds, the script puts the previous tag back and the job fails.
  3. After a good deploy, deletes all but the 3 newest image versions in GHCR. The VPS keeps the same 3.
- The VPS compose file pulls the image; it no longer builds. Its copy in the repo is `deploy/docker-compose.vps.yml`.
- The VPS logs in to GHCR with the job's own short-lived token in a throwaway Docker config, so no registry credential is stored on the server.
- Images are built without provenance or SBOM attestations, so each build is exactly one GHCR version and "keep 3" means 3 builds.
- Database migrations stay manual (ADR 0007): run them before merging a pull request that needs them.

## Options considered

- Keep manual deploys: no PR checks, and every release depends on one person's machine and memory.
- Build on the VPS from CI (copy the source, build there): uses the server's CPU, and the image that ran is not kept anywhere else.
- Docker Hub: another account and token; GHCR comes with the repository and `GITHUB_TOKEN`.
- Watchtower pulling `:latest`: no record of which commit is live, no health gate, no rollback in the job.

## Consequences

- Merging is deploying. A red `main` deploy means production stayed on the previous image.
- Rollback is setting `IMAGE_TAG` to one of the 2 older shas in the VPS `.env` and `docker compose up -d`; older builds are gone.
- Changing the API URL or key is a change to the repo Variables plus a re-run of the deploy workflow.
- `.env` on the VPS holds only `IMAGE_TAG`; `deploy.sh` and `releases/` are retired.
- Steps are in `docs/deploy.md`.
