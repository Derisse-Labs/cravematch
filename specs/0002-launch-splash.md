# 0002. Launch splash screen

- Status: Implemented
- Date: 2026-12-04
- ADRs: none

## Goal

Opening the app shows a blank page until the bundle runs. Show a branded splash instead, like a native app launch.

## Scope

In scope:
- A splash drawn by `index.html` itself (inline markup and CSS), so it paints before any JavaScript loads.
- Light and dark versions from `prefers-color-scheme`, using the 0001 palette grounds.
- Dismissal once the app has rendered.

Out of scope:
- iOS `apple-touch-startup-image` PNGs (one per device size); the inline splash covers the gap after the system's own launch screen.
- Any change to the app's screens or session behavior.

## Behavior

- The splash fills the screen: the app icon (96px) centered, "CraveMatch" under it, on `#f1f3ef` (light) or `#0c0f0d` (dark).
- The icon and name ease in (scale 0.92 to 1, fade) on load.
- After React's first render the splash fades out while the icon grows slightly, then it is removed from the DOM. It stays at least until about 700 ms after navigation start, so a fast load does not flash it; a slow load dismisses it as soon as the app is ready.
- With reduced motion there is no scaling; the splash simply disappears when the app is ready.
- Android's installed-app splash keeps using the manifest (`background_color`, icon), which already matches.

## Data and API

None.

## Acceptance criteria

- [ ] The splash is visible in the first paint, before the JavaScript bundle runs.
- [ ] It is removed from the DOM after the app renders, and never blocks taps on the app afterwards.
- [ ] Light and dark versions match the app grounds.
- [ ] Reduced motion: no scale animation.
- [ ] `pnpm build` passes.
