# 0003. Notice a partner leaving on every in-room screen

- Status: Draft
- Date: 2026-12-05
- ADRs: docs/adrs/0005-room-rules-enforced-in-the-database.md, docs/adrs/0006-realtime-with-refetch-and-polling-fallback.md

## Goal

When one player leaves, the other phone only notices on Preferences or Swipe. On Match or Locations, a guest whose host has left stays in a deleted room with no "Room expired". A host whose guest has left keeps showing a match the database has already cleared. Both phones should follow the room rules on every screen.

## Scope

In scope:
- Room sync (Realtime, refetch and the 10-second poll) runs on every in-room step: `preferences`, `swipe`, `match`, `result`.
- The host is told when the guest leaves, on any step.
- `RoomState` reports whether a guest is in the room (from the members query `getRoomStateRequest` already runs).

Out of scope:
- Database, RPC or policy changes. `leave_room` already deletes the room (host) or removes the guest's likes and clears `matched_food_id` (guest).
- Telling the guest anything beyond today's "Room expired" path.
- Keeping a result screen after its match is cleared (see Open questions).

## Behavior

Room sync
- While `roomId` and `role` are set and the step is `preferences`, `swipe`, `match` or `result`, the hook keeps the Realtime subscription, the debounced refetch and the 10-second fallback poll running. Today they run only on `preferences` and `swipe` (`lib/use-room-session.ts`, the sync effect).
- The subscription is set up once per room, not torn down and rebuilt on each step change, so no events are missed in between. Step-dependent decisions read the current step from a ref.

Host leaves (room deleted)
- On any in-room step the guest is sent home with "Room expired. Create a new room." and the stored session is cleared, as today on Swipe.

Guest leaves (guest removed, likes deleted, match cleared)
- Host on `match` or `result`: goes back to `swipe` and sees the toast "Your partner left. Share code 1234 to swipe with someone new." (with the real code). The host's own likes are kept, so a new guest can match on them.
- Host on `preferences` or `swipe`: stays put and sees the same toast.
- The notice fires once per departure: only when the last sync saw a guest and this one doesn't. A guest who has not joined yet never triggers it.

Match still present
- A sync that finds the match unchanged never moves a player backwards: `result` stays `result` (today's rule would set it to `match`), and `match` stays `match`.
- The first match still wins; a later sync never replaces `matchedFood`.

Errors
- A failed sync on `match` or `result` keeps the screen and shows the network error in the toast (`lib/error-copy.ts` wording). It never sends the player home; only a successful sync that finds no room does.

Refresh
- Unchanged: refresh restores `roomId`, `roomCode` and `role`, opens Swipe, and the first sync moves to `match` if a match exists. `result` stays local to each device and is not restored.

## Data and API

- `RoomState` gains `hasGuest: boolean`, true when `room_members` has a row with role `B`. Computed in `getRoomStateRequest` from the query it already makes.
- No new tables, columns, RPCs, policies or Realtime channels.

## Acceptance criteria

- [ ] Host leaves while the guest is on Match: the guest reaches Home with "Room expired. Create a new room." within 2 s with Realtime, and within 12 s with Realtime blocked (poll only).
- [ ] Same with the guest on Locations.
- [ ] Guest leaves while the host is on Match: the host returns to Swipe with the partner-left toast. The DB shows the host's likes kept and `matched_food_id` null.
- [ ] Same with the host on Locations.
- [ ] Guest leaves while the host is on Swipe or Preferences: the host stays and sees the toast once.
- [ ] A new guest who joins after that can match with the host as usual.
- [ ] With both players present, a host or guest on Locations is never moved to Match by a sync. Leave the screen open for 30 s with the poll running.
- [ ] A sync failure on Match or Locations (offline) shows the toast and keeps the screen. Coming back online resumes syncing.
- [ ] The third-player, unknown-code and refresh rules from `agents.md` still pass.
- [ ] `pnpm build` passes.

## Open questions

- When the guest leaves, should a host who is on Locations stay there (with a toast and a "Swipe again" button) instead of being sent back to Swipe? The default above sends them back, because the database has already cleared the match.
