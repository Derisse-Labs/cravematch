# 0005. Room rules and the match are enforced in the database

- Status: Accepted
- Date: 2026-12-04

## Context

With no server of our own (ADR 0002), anything the app enforces can be bypassed by calling the API directly. The rules that matter are: at most two players per room, players only see their own room, a like belongs to the player who made it, and both phones must agree on the match even when both like the same food at the same moment.

## Decision

- Tables `rooms`, `room_members` and `likes` in schema `cravematch`, all with row-level security.
- Rooms and members are written only through `SECURITY DEFINER` functions with an empty `search_path`: `create_room()` (caller becomes player A), `join_room(code)` (caller becomes player B; a third player is refused), `leave_room(room_id)` (the host deletes the room; the guest leaves and the match is cleared).
- Players may insert likes only as themselves, in a room they belong to. The host may update only `place_prompt` and `preferences_ready`.
- The trigger `sync_match` on `likes` locks the room row, then sets `matched_food_id` when the other player already liked the same food. The first match wins.
- Rooms over a day old are deleted inside `create_room()`; there is no scheduled job.

## Options considered

- Decide the match in the app: two phones can disagree, and a modified client could fake a match.
- A database function the app calls after each like: one more request, and still racy without a lock.
- A cron job for old rooms: another moving part; cleanup on room creation is enough at this scale.

## Consequences

- Both phones always see the same match, decided once.
- The app's code is thin: it reads its room and reacts to changes.
- Some errors surface with awkward HTTP codes (an unknown room code comes back as a 500, from error code `P0002`); the app shows the database's message.
- Old rooms are only deleted when someone creates a new room.
