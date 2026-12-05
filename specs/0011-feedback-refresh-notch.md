# 0011. Color flash instead of swipe icons, pull to refresh, clear top bar on iPhone

- Status: Implemented
- Date: 2026-12-05
- ADRs: none

## Goal

Three problems on phones: the large icon shown after a like or skip is unwanted, there is no way to refresh in the installed app, and on iPhone the room's top bar looks blurred under the notch.

## Scope

In scope:
- Replacing the like/skip icon overlay with a color tint.
- Pull to refresh.
- Top bar position on iPhone.

Out of scope:
- The card swipe motion, the "Like" / "Nope" stamps shown while dragging, button press states and haptics.

## Behavior

1. After a like or skip (button or swipe), no heart or chopstick icon appears. While the card is being swiped, a semi-transparent tint (green for like, white for skip) shows on the next picture and fades out as the card flies away. Nothing is tinted once the swipe is over; a cancelled drag fades the tint out.
2. Pulling down from the top shows a spinner; releasing past the threshold refreshes. A shorter pull springs back.
   - Home: the page reloads (also picks up a new version and a fresh deck).
   - In a room (Preferences, Swipe, Match): the room state is fetched again and the Realtime subscription restarts. No page reload, so the swipe position is kept. A failure shows the existing sync error toast.
   - A pull that starts on a food card still moves the card. Scrollable content refreshes only when already at its top.
   - Locations: no pull to refresh (the map and bottom sheet own the drag).
3. On iPhone, the whole top bar (Leave button, room code, Host/Guest) is sharp and sits fully below the notch or Dynamic Island, in Safari and in the installed app.

## Data and API

None. Front end only.

## Acceptance criteria

- [ ] Swiping right tints the next picture green, left white, only during the swipe; no icon appears.
- [ ] Pull on Home reloads the page.
- [ ] Pull in a room refetches the room and keeps the current dish.
- [ ] Dragging a card never triggers a refresh.
- [ ] On the user's iPhone, no part of the room's top bar is blurred or covered.
- [x] `pnpm build` passes.

## Open questions

- The blur has not been reproduced here; it needs a check on the real iPhone.
