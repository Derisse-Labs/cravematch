# 0006. Live updates through Realtime, with refetch and a polling fallback

- Status: Accepted
- Date: 2026-12-04

## Context

When one player joins, saves the place prompt, or completes a match, the other phone must update within about a second. Phones on mobile networks drop connections, and a new Realtime channel can take a few seconds before its first event arrives.

## Decision

- Subscribe to Supabase Realtime `postgres_changes` for the room's rows in `rooms`, `room_members` and `likes`. The three tables are added to the `supabase_realtime` publication as an admin step (`bootstrap/cravematch-realtime.sql`).
- Treat every event as a hint: re-read the room's state (debounced by 150 ms) instead of applying the event's payload.
- Re-read once the channel reports `SUBSCRIBED`, to catch anything missed while it was starting.
- Listen to all `DELETE` events on `rooms` and check the id in the app, because delete events cannot be filtered.
- Also re-read every 10 seconds, in case the connection silently drops.

## Options considered

- Polling only: simple, but slow (seconds of lag) or wasteful (frequent requests).
- Apply event payloads directly: fewer requests, but a missed or out-of-order event leaves the phone wrong until reload.
- Realtime broadcast channels: needs app code to send each change, and does not read from the database.

## Consequences

- Measured on the live site: a match reaches both phones in about 1.3 s; when the host leaves, the guest is sent home in about 1 s.
- A few extra reads per change, which is negligible for two users.
- The publication step must be repeated for any new table that needs live updates.
