# 0009. Pick up a new version without repeated refreshes

- Status: Implemented
- Date: 2026-12-05
- ADRs: none

## Goal

After a deploy, users have to refresh several times before they see the new version, and installed phones can keep the old one for days. The app should switch to a new version by itself, at a moment that never interrupts a room.

## Scope

In scope:
- How the service worker is registered and when a waiting update is applied (`vite.config.ts`, `src/main.tsx`, a small hook in `lib/`).
- Checking for updates when the app comes back to the foreground.

Out of scope:
- An "Update available" banner or button. The update is applied without asking.
- Changes to nginx caching. `index.html`, `sw.js`, `registerSW.js` and the manifest are already `no-cache`.
- Keeping an old client and a new client compatible with the same database. Migrations stay forward-only, as today.

## Behavior

Why it happens today: `registerType: "autoUpdate"` is set, but nothing reloads the page. The first load after a deploy is served from the old precache while the new service worker installs in the background. The new version only shows on a later refresh, once that install has finished.

New behavior:
1. The service worker is registered from `src/main.tsx` with `registerSW` from `virtual:pwa-register`, still in `autoUpdate` mode. A new worker installs and takes control in the background, but the page keeps running the version it loaded: the plugin's immediate reload is replaced by `onNeedReload`, which only marks a reload as pending.
2. When a reload is pending and the user is on Home and nothing is loading (not creating or joining), the page reloads once into the new version, even when Home shows an error: the error may come from the old version itself, for example an API key that was replaced. On a normal launch this happens while the splash or Home is showing, so the user sees at most one quick reload.
3. When a reload is pending and the user is in a room (Preferences, Swipe, Match or Locations), nothing happens. The reload happens the next time they are on an idle Home, for example after leaving the room. If they never get there, the next launch loads the new version.
4. A guest who opens a `?room=` link goes straight to Swipe, so the update waits until they reach Home. The room is never interrupted.
5. When the app comes back to the foreground (`visibilitychange` to visible), it asks the browser to check for a new `sw.js`, at most once a minute. This is how an installed phone that stays open in the background picks up a deploy.
6. If the update check fails (offline, server down), nothing is shown and the current version keeps running.
7. The running page never needs a file from the old version once it has loaded: the app is one JS bundle plus the `workbox-window` chunk loaded at start, with no lazy chunks. If lazy chunks are ever added, this must be revisited.
8. Why not prompt mode (a waiting worker applied on Home): pages running today's version never tell a waiting worker to take over, so every installed phone would keep the old version until the app is fully closed. `autoUpdate` with a deferred reload has no such one-time trap.

## Data and API

None. Front end only:
- `vite.config.ts`: keep `registerType: "autoUpdate"`, set `injectRegister: false` (the app registers the worker itself).
- `package.json`: add `workbox-window` (needed by `virtual:pwa-register`).
- `lib/app-update.ts` (new): `startAppUpdates()` registers the worker with `onNeedReload` and the foreground check; `useReloadForUpdateWhen(canReload)` reloads once when a reload is pending and `canReload` is true.
- `src/main.tsx`: calls `startAppUpdates()` (production builds only).
- `components/crave-match-app.tsx`: `useReloadForUpdateWhen(step === "home" && !isLoading)`.
- `src/vite-env.d.ts`: references the `vite-plugin-pwa/vanillajs` types.

## Acceptance criteria

- [ ] Deploy a new version, then open the site once in a desktop browser that has the old one: the new version shows after one automatic reload, with no manual refresh.
- [ ] Same on an installed iPhone PWA brought back from the background: the new version shows without closing the app or refreshing by hand.
- [ ] With a new version waiting, a user in Swipe keeps swiping with no reload. Leaving the room to Home triggers the single reload.
- [ ] A guest opening a `?room=` link while an update is waiting joins and swipes with no reload.
- [ ] Offline, the app starts from the cache as before and shows no error about updates.
- [ ] No reload loop: after the reload, the app stays on the new version and does not reload again.
- [ ] `pnpm build` passes.

## Open questions

- None. No "Updated" toast after the reload (decided 2026-12-05).
