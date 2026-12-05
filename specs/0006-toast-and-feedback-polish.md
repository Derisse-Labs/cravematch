# 0006. Toast placement and one-shot swipe feedback

- Status: Implemented
- Date: 2026-12-05
- ADRs: none

## Goal

Two glitches seen in the live test: the toast covers the top bar (room code and Leave button) while it shows, and the like/skip feedback animation plays again whenever the Swipe screen comes back (for example after the partner leaves the match screen).

## Scope

In scope:
- Where the toast sits on screen.
- Clearing the like/skip feedback once its animation ends.

Out of scope:
- Toast copy, timing (5 s auto-dismiss) and tone.
- The feedback animation itself.

## Behavior

- The toast sits just below the 52 px top bar (below the safe area plus the bar), so the room code and the Leave button stay visible and tappable while it shows. Tapping the toast still dismisses it.
- The like/skip feedback plays once per like or skip. When its animation ends it is removed. Leaving Swipe and coming back (match cleared, end of deck, refresh) shows no feedback until the next like or skip.
- Reduced motion: the fade-only feedback is removed the same way when it ends.

## Data and API

None.

## Acceptance criteria

- [x] With a toast showing on Swipe, Match or Places, the top bar's Leave button is not covered and can be tapped.
- [x] After a like, the feedback overlay is gone from the DOM once its animation ends.
- [x] When the host is sent back to Swipe because the guest left the match, no feedback animation plays.
