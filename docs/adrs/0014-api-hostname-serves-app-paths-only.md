# 0014. The API hostname serves app paths only

- Status: Accepted
- Date: 2026-12-17
- Supersedes: 0008

## Context

ADR 0008 gave apps their own hostname, `api.derisselabs.com`, without Cloudflare Access. Its router matched the hostname alone, so it forwarded every path to the gateway, and the gateway sends any path it does not know to Studio. ADR 0008 also says Studio must never be reachable through a hostname without Access; nothing enforced that.

## Decision

- `api.derisselabs.com` forwards only the paths apps use: `/auth/v1/`, `/rest/v1/`, `/graphql/v1`, `/realtime/v1/`, `/storage/v1/`, `/functions/v1/` and `/.well-known/oauth-authorization-server/auth/v1`. Traefik answers 404 to everything else.
- The rest of ADR 0008 stands: Studio only at `supabase.derisselabs.com` behind Cloudflare Access, the gateway's own Studio password off, both hostnames open to Cloudflare's IP addresses only, and gateway changes made from the stock file.
- The instance's JWT secret, anon key and `service_role` key were replaced on the same day. The key that signs user sessions was kept, so players stayed signed in.

## Options considered

- Block only Studio's paths: a new Studio path would be public by default.
- Turn the gateway's Studio password back on: a second login for one person, and it needs an edit to the gateway config, which broke sign-in once before.
- Cloudflare Access on the API hostname: it breaks API calls (ADR 0008).

## Consequences

- A new kind of API path has to be added to the router rule before apps can use it.
- After any router or gateway change, `https://api.derisselabs.com/project/default` must return 404.
- App images built before 2026-12-17 carry the old anon key, so they no longer work as rollbacks.
