# 0010. Say host and guest, not player, on screen

- Status: Approved
- Date: 2026-12-05
- ADRs: none

## Goal

The app calls its users "players" in a few places, which reads like a game. On screen, people should be the host and the guest, matching the wording in `agents.md`.

## Scope

In scope, every text a user can see:
- The Swipe top bar subtitle: `Player A` / `Player B`.
- The join error from the database: "Room already has two players."
- The client error "Player is not active in this room." (`lib/room-client.ts`), shown when the user's own membership is missing after creating or joining a room.

Out of scope:
- Code names that users never see (`playerA`, `playerB` in `lib/types.ts` and `lib/room-client.ts`, comments, the `A` / `B` role values in the database). Renaming them is churn with no visible change.
- Older specs and ADRs. They are records and stay as written.

## Behavior

1. Swipe top bar: the subtitle shows `Host` for role A and `Guest` for role B, instead of `Player A` / `Player B`.
2. Joining a room that already has a guest shows "Room is full." on Home, in place of "Room already has two players.". Everything else about the error is unchanged (Home, code filled in, same toast style).
3. A missing membership after create or join shows "You're not in this room anymore. Create or join a room." in place of "Player is not active in this room.".
4. No other text, layout or flow changes.

## Data and API

- New forward migration `db/migrations/20261205200000_room_full_message.sql`: `create or replace function cravematch.join_room(...)` with the same signature, body and grants as today, only the message changed to `'Room is full.'` (same errcode `P0001`). Back up production before running it, as for any migration.
- Old clients keep working: the client only displays the message, it never matches on its text.
- `agents.md`: the third-user rule quotes "Room is full.".
- Front end: `components/swipe-screen.tsx` (subtitle), `lib/room-client.ts` (error text).

## Acceptance criteria

- [ ] On Swipe, the host's top bar reads `Host` and the guest's reads `Guest`.
- [ ] A third phone joining a full room sees "Room is full." on Home, with the code filled in.
- [ ] `select prosrc from pg_proc where proname = 'join_room'` on production no longer contains "players".
- [ ] No user-visible "player" text remains: `grep -rni player components lib src index.html` matches only code names and comments.
- [ ] `pnpm build` passes.

## Open questions

- None. "Room is full." chosen (2026-12-05).
