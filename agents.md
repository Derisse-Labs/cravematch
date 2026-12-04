# Agents Notes

## Goal
- Build a minimal mobile-first "Tinder for Vietnamese food" demo called `CraveMatch`.
- Two phones join the same room code, like foods, and both see a match when they overlap.

## Hard Constraints
- Vite + React + TypeScript PWA (`vite-plugin-pwa`), Tailwind v4.
- Single page only. No route-based UI flow.
- Rooms live in self-hosted Supabase (schema `cravematch`); players sign in anonymously.
- Use only the static food data in `lib/foods.ts`.
- Sync with Supabase Realtime, with a slow poll as fallback.
- Keep the app fast and simple.

## Architecture
- `index.html` + `src/main.tsx` mount the client app; global styles in `src/index.css`.
- UI lives in `components/`.
- Logic and business rules live in `lib/`.
- `lib/supabase.ts` creates the client and the anonymous session.
- `lib/room-client.ts` talks to Supabase (RPCs `create_room`, `join_room`, `leave_room`; tables `rooms`, `room_members`, `likes`).
- Schema and RLS: `db/migrations/`. Matches are set by a database trigger.

## UI References
- Use `ui-samples/swipe-screen.html` for swipe-screen styling direction.
- Use `ui-samples/match-screen.html` for match-screen styling direction.
- Use `ui-samples/locations-screen.html` for locations-screen styling direction.
- Treat samples as inspiration, not exact structure.

## Behavior Rules
- First user to create a room is Player A.
- Second user to join is Player B.
- Third user must be rejected.
- Room codes are normalized to uppercase trimmed values.
- Refresh restores `roomCode` and `role` from local storage.
- Swiping right likes. Swiping left skips.
- Keep buttons visible even with gestures enabled.
- When a shared match exists, both devices switch to the match screen.
- The result screen transition is local to each device.

## Local Demo Notes
- Copy `.env.example` to `.env` and set the Supabase URL and anon key.
- Run `pnpm dev`.
- App binds to `0.0.0.0` for local network testing.
- Open the host machine LAN IP on both phones.
