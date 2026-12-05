# 0009. nginx in Docker behind Traefik, deployed by hand

- Status: Superseded by 0013
- Date: 2026-12-04

## Context

The app is a folder of static files (ADR 0002). The Derisse Labs VPS already runs Traefik on the `proxy` network, with Let's Encrypt certificates, behind Cloudflare's wildcard DNS for `*.derisselabs.com`. There is no CI pipeline or container registry yet.

## Decision

- A two-stage Docker image: node builds the app with `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` as build arguments, then nginx serves `dist/`.
- One container, `cravematch-web`, in `~/docker/cravematch` on the VPS, routed by Traefik labels to `cravematch.derisselabs.com`.
- Releases are deployed by hand: a `git archive` tarball is copied to `releases/`, and `deploy.sh` unpacks it, builds the image tagged with the commit's short id, and restarts the container. Rollback is the same command with an older tarball.
- The container's health check calls `http://127.0.0.1/`, because the image's busybox `wget` resolves `localhost` to IPv6, where nginx does not listen.

## Options considered

- A static host (Vercel, Cloudflare Pages): free and simple, but splits hosting from the SOP's single VPS setup.
- CI building images into a registry: the SOP's target, deferred until there is more than one app shipping often.
- Building on the Mac and copying `dist/`: no record on the server of which commit is live.

## Consequences

- Every release is a commit-tagged image and a kept tarball, so rolling back is one command.
- Changing the API URL or key needs a rebuild (`./deploy.sh` with no argument), because Vite bakes them in.
- Deploys depend on someone with SSH access; CI is a later ADR.
- Steps are in `docs/deploy.md`.
