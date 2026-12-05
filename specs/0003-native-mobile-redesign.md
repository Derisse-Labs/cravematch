# 0003. Native-feeling mobile redesign

- Status: Implemented
- Date: 2026-12-04
- ADRs: docs/adrs/0002-vite-react-pwa-instead-of-nextjs.md (still a PWA, no new stack)

## Goal

The app reads as a generic AI-made web page: tracked uppercase eyebrows, glass cards, gradient blobs, filler copy, desktop hover effects. Redesign every screen so that, installed on a phone, it looks and behaves like a native iOS/Android app, with the same features.

## Scope

In scope:
- Visual redesign of all five screens (home, preferences, swipe, match, locations) and shared components.
- Native interaction details: touch feedback, transitions between steps, swipe physics, bottom sheet, safe areas, no page bounce, light and dark mode.
- Copy cleanup: remove filler and labels such as "Mobile demo", "Da Nang picks", "AI filter", "Live map", tips about Wi-Fi.
- Desktop keeps working: the app renders in a centered phone-width column, no fake device frame.

Out of scope:
- Any change to rooms, matching, sync, RPCs, the database or `lib/use-room-session.ts` behavior.
- New features (accounts, history, chat, real place search).
- New runtime dependencies (motion is CSS + the existing gesture hook).

## Behavior

Design language
- System font stack (`-apple-system, system-ui, Roboto, ...`); drop Plus Jakarta Sans. Sentence case everywhere; no letter-spaced uppercase labels.
- One accent color, basil green (`#1f6b45` light, `#237a4e` dark fill, `#66cf92` dark text), used only for the primary action, the like state and the room-code plate. Neutrals are tinted toward the herb: light ground `#f1f3ef`, surfaces `#ffffff`, fill `#e4e8e2`, text `#111612` / `#5d665f`; dark ground `#0c0f0d`, surfaces `#171b18`, fill `#232925`, text `#f3f5f2` / `#9aa39c`. Errors use red (`#c4161c` / `#ff6961`). Grouped background + plain cards, hairline separators, no glass, no colored shadows, no radial gradients.
- Light and dark themes from `prefers-color-scheme`; `theme-color` meta follows the theme.
- Tap feedback is a press state (opacity/scale on `:active`), never hover scaling. `-webkit-tap-highlight-color: transparent`, no text selection on controls, `overscroll-behavior: none` on the document, scrolling only inside screen bodies.
- Every screen has a top bar (title, room code chip, close button) inside `env(safe-area-inset-top)` and a bottom action area inside `env(safe-area-inset-bottom)`. Hit targets ≥ 44px.
- Step changes animate: forward steps slide/fade in, match presents as a full-screen modal scaling up, all disabled under `prefers-reduced-motion`.
- Haptic tick via `navigator.vibrate` on like, skip and match where supported (no-op elsewhere).

Home
- Large title "CraveMatch", one line of purpose copy, a food-photo hero.
- Primary button "Create room".
- "Join a room": a 4-box code field (one digit per box, numeric keypad, auto-advance, paste fills all) and a "Join" button enabled at 4 digits. Same input normalization as today (trim, uppercase, strip leading `FOOD`).
- Errors show inline under the field they belong to.

Preferences (host only)
- Title "Room 1234" with a share/copy control for the code (Web Share API, falling back to clipboard copy with a "Copied" confirmation).
- "Waiting for your partner" status is shown only if the session already exposes it; otherwise not added.
- A text field "What are you in the mood for?" with tappable suggestion chips (cheap, close, top rated, cozy, date night) that append to the text. 140-char limit kept.
- Bottom actions: "Continue" (primary), "Skip" (text button, sorts by distance as today).

Swipe
- Compact top bar: close, room code, "Player A/B".
- Full-bleed card stack: current card on top, next card visible behind at reduced scale and rising to full scale as the top card is dragged.
- Card shows photo, name, emoji and a one-line photo credit (spec 0001). While dragging, a "Like" / "Nope" stamp fades in with drag distance; the card rotates around its bottom edge.
- Release past the threshold flies the card out along the drag direction; otherwise it springs back. Velocity flick also counts.
- Skip and Like buttons stay visible below the stack. No instructional copy. Pressing one plays the same motion as a finger swipe: the card is dragged past the threshold (tilting, its "Nope" / "Like" stamp fading in, the back card rising, the button swelling) and then released with the same fly-out, to the left for Skip and to the right for Like.
- Every like or skip (drag, flick or button) plays a short confirmation over the stack: a like pops a basil heart badge with a ring and a toss of herb leaves; a skip draws a cross from two chopsticks sliding in. It fades out in under a second; with reduced motion it only fades.
- After the last dish (spec 0002) the stack is replaced by a plain surface card, "That's every dish." with its explanation, and a primary "Start over" button in the bottom bar; Like and Skip are hidden.
- Errors appear as a toast at the top, not inside the layout.

Match
- Full-screen modal: both-likes headline "It's a match", the food photo large, food name, primary "See places", secondary close. Confetti kept but toned down (one burst, accent + neutral colors).

Locations
- Map fills the top of the screen (existing embed, existing ranking).
- A bottom sheet holds the ranked list; it has a grab handle and two snap points (half and full) by drag, and the list scrolls inside it at full.
- Each row: rank, name, distance · price, chevron (no rating: spec 0001 removed it). Tapping a row selects it and recenters the map; the selected row shows the address, tags and an "Open in Maps" button.
- The preference summary sits as a small caption at the top of the sheet.
- The last item of the list credits OpenStreetMap and the dish photo's author and license (spec 0001).

Error cases (unchanged rules, new presentation)
- "Room not found.", "Room already has two players.", "Room expired. Create a new room." and network errors show as inline errors on Home or as a toast elsewhere.
- Leaving from any screen keeps today's confirm-free behavior.

## Data and API

None. Props from `useRoomSession` stay the same; components may be split or renamed. `lib/use-swipe-gesture.ts` may change its internals and return shape (drag progress for the stamp and the back card, velocity flick) but keeps the like/skip callbacks.

## Acceptance criteria

- [ ] Two browser contexts at 390×844 can create a room, join by code, swipe, both see the match and reach the locations screen against the local Supabase stack.
- [ ] Every behavior rule in `agents.md` still holds (third player rejected, unknown code rejected, host leave sends guest home, guest leave clears match, refresh restores the room).
- [ ] No uppercase tracked labels, glass/blur panels, radial gradients or colored shadows remain in `components/` and `src/index.css`.
- [ ] Light and dark mode both render with readable contrast (WCAG AA for text).
- [ ] Swipe: drag shows the stamp and lifts the back card; release below threshold springs back; past threshold or flick likes/skips; buttons still work.
- [ ] Locations sheet drags between half and full; tapping a row recenters the map.
- [ ] The 4-box code field accepts typing, backspace and paste.
- [ ] Safe areas respected in standalone mode (no content under the notch or home indicator); the document does not rubber-band.
- [ ] Reduced motion disables slide/scale transitions and fly-out animation.
- [ ] `pnpm build` passes; screenshots of every screen in light and dark are attached to the PR.

## Open questions

- None blocking. Direction defaults to an iOS-leaning look (it also reads native on Android); say if you want Material instead.
