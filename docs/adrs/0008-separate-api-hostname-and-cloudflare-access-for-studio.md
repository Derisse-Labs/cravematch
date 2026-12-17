# 0008. A separate API hostname; Studio behind Cloudflare Access only

- Status: Superseded by 0014
- Date: 2026-12-04

## Context

Supabase was reachable only at `supabase.derisselabs.com`, which is protected by Cloudflare Access so that only the maintainer can open Studio. Access protects a whole hostname: the app's API calls carry no Access cookie, so each one received a redirect to the login page instead of data.

Separately, the self-hosted gateway (Envoy, service `api-gw`) asks for a username and password before Studio. With Access in front, that was a second login. A hand edit on 2026-10-19 removed that prompt but also merged five routes into their neighbours, which left sign-in (`/auth/v1`) open only to the admin key. Apps using the anon key were refused with `RBAC: access denied`.

## Decision

- Apps reach Supabase at `api.derisselabs.com`: a second Traefik router (`supabase-api`) to the same gateway, without Cloudflare Access, accepting only traffic from Cloudflare's IP addresses.
- Studio stays at `supabase.derisselabs.com`, behind Cloudflare Access.
- The gateway's own Studio password stays off. The gateway config was rebuilt from the clean copy saved before the 2026-10-19 edit, removing only the password prompt, and checked with `envoy --mode validate`.
- Future gateway changes start from the stock file and are compared with `diff` before use.

## Options considered

- Cloudflare Access service tokens for the app: the token would sit inside a public app, which defeats it.
- An Access bypass rule for API paths on the same hostname: works, but mixes the admin and public faces of one hostname, and is easy to break when rules change.
- Keep the gateway's Studio password as well: two logins for one person, with no added protection behind Access.

## Consequences

- The app's security rests on the API key and row-level security (ADR 0005), as on any Supabase project.
- Studio's only gate is Cloudflare Access: it must never be routed through a hostname without it.
- Installed apps use a hostname we control, so the backend can move later with a DNS change (SOP).
- The fix and its checks are written up in "Supabase fix: Cloudflare login and the Envoy gateway" (Claude doc) and in the SOP.
