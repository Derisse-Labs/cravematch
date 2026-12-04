# 0002. Stop at the end of the deck

- Status: Implemented
- Date: 2026-12-04
- ADRs: docs/adrs/0006-realtime-with-refetch-and-polling-fallback.md

## Goal

Today the swipe deck loops back to the first dish without telling the player. Once a player has seen every dish, the deck should stop and say so.

## Scope

In scope:
- An end-of-deck message on the swipe screen, per device.
- A way to go through the deck again.

Out of scope:
- Saving swipe progress across a refresh (a refresh still starts at the first dish).
- Telling a player how far their partner has got.

## Behavior

1. A player swipes or taps through the dishes in order. After the last dish, the card, the Like and Skip buttons, and the drag hint are replaced by a panel:
   - Title: "That's every dish."
   - Text: "No match yet. If your partner likes one of your picks, the match shows up here."
   - Button: "Start over", which goes back to the first dish. Earlier likes are kept, so liking a dish again does no harm.
2. While the panel is up, the room keeps listening (Realtime plus the 10-second poll). If the partner likes a dish this player liked, both devices go to the match screen as usual.
3. A like sent from the last card that creates a match goes to the match screen, not the panel.
4. Each device reaches the end on its own; the partner's screen does not change.
5. Leaving the room from the panel works as it does from the swipe screen.

## Data and API

- `lib/use-room-session.ts`: `currentIndex` stops at `foods.length` instead of wrapping; expose `isDeckFinished` and `restartDeck()`.
- `components/swipe-screen.tsx`: renders the panel when `isDeckFinished`.
- No database change.

## Acceptance criteria

- [ ] After the last dish, the panel shows and no card or buttons are visible.
- [ ] "Start over" shows the first dish again.
- [ ] With the panel up, a partner's matching like moves both devices to the match screen.
- [ ] A matching like on the last card goes straight to the match screen.
- [ ] `pnpm build` passes.

## Open questions

- None.
