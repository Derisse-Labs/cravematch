# 0007. Share a link that joins the room

- Status: Implemented
- Date: 2026-12-05
- ADRs: none

## Goal

Today Share sends the bare site URL plus the code in the text, so the guest still has to type the code. The shared link should drop the guest straight into the room.

## Scope

In scope:
- The link Share sends or copies.
- Opening that link: join the room automatically.

Out of scope:
- QR codes, deep links into an installed PWA (iOS opens shared links in Safari, not the home-screen app).
- The partner-left toast copy ("Share code 1234 ...") stays as is.

## Behavior

Link format: `https://cravematch.derisselabs.com/?room=1234` (a query parameter, so the app stays a single page with no routes).

Sharing (host, Preferences screen):
1. Share opens the system share sheet with title "CraveMatch", text "Join my CraveMatch room 1234" and the link above.
2. With no share sheet, the link (not just the code) is copied and the button shows "Copied".

Opening the link:
1. On load the app reads `room`, then removes it from the address bar (`history.replaceState`), so a refresh or a later "Add to Home Screen" does not join again.
2. The code goes through the same cleanup as typed input (trim, uppercase, strip a leading `FOOD`). A value that is not 4 digits is ignored and Home shows as usual.
3. Not in a room: join it at once, as if the code were typed and Join tapped. The guest lands on Swipe.
4. Already in that same room (for example the host opening their own link): restore the room as on a refresh.
5. Already in a different room: stay in the current room and show the info toast "You're already in room 5678. Leave it to join 1234." Nothing is left or deleted automatically.
6. Join errors show on Home exactly as for a typed code, with the code filled in: "Room not found.", "Room already has two players.", or the no-connection message.

## Data and API

None. Uses the existing `join_room` RPC.

## Acceptance criteria

- [x] Share passes `<origin>/?room=<code>` as the share URL; the clipboard fallback copies the same link.
- [x] Opening the link on a fresh device lands on Swipe as Player B, with no typing.
- [x] After opening, the address bar shows no `?room=`; refreshing restores the room and does not join again.
- [x] Opening the link for an unknown or full room shows the matching error on Home with the code filled in.
- [x] Opening a link while in another room keeps the current room and shows the toast.
- [x] The host opening their own link restores their room as host.
