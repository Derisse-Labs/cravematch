# 0002. A Vite + React PWA instead of Next.js

- Status: Accepted
- Date: 2026-12-04

## Context

The hackathon version was a Next.js app that kept rooms in server memory through API routes. The real users are two people, each on a phone. Server memory loses rooms on every restart and cannot be shared between instances, and a Node server is one more thing to run.

Once rooms moved to Supabase (ADR 0003), the server had nothing left to do: Supabase provides the API, auth and live updates.

## Decision

Build CraveMatch as a static single-page app: Vite, React 19, TypeScript, Tailwind CSS v4, and `vite-plugin-pwa` for installing it and for offline loading. No server of our own; the app talks to Supabase directly.

## Options considered

- Keep Next.js: server rendering and API routes bring nothing to a two-user app that is all client-side, and they need a Node runtime.
- Next.js static export: possible, but keeps Next's build and conventions for no benefit.
- A native app: two app-store builds and reviews for two users.

## Consequences

- The app is a folder of static files, served by nginx (ADR 0009).
- Every rule about who may do what has to live in the database (ADR 0005), because there is no server to enforce it.
- The Supabase URL and anon key are built into the app. Both are public by design.
- One page only: the screen is chosen by a `step` value, not by routes.
