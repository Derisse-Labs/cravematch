import { useEffect, useSyncExternalStore } from "react";
import { registerSW } from "virtual:pwa-register";

// Spec 0009: a new version installs and takes control in the background, but the page keeps
// running the version it loaded. The reload that shows the new version waits until the user is
// somewhere safe, so a room is never interrupted. This is safe because the app is one bundle with
// no lazy chunks: the running page never needs a file from the old, now deleted, precache.

const FOREGROUND_CHECK_MS = 60_000;

let reloadPending = false;
let reloading = false;
const listeners = new Set<() => void>();

function markReloadPending() {
  reloadPending = true;
  listeners.forEach((listener) => listener());
}

/** Registers the service worker. Production only: dev has no service worker. */
export function startAppUpdates() {
  if (!import.meta.env.PROD) {
    return;
  }

  let lastCheck = Date.now();

  registerSW({
    immediate: true,
    // Replaces the plugin's immediate reload when a new version takes control.
    onNeedReload: markReloadPending,
    onRegisteredSW(_swUrl, registration) {
      if (!registration) {
        return;
      }

      // An installed PWA can stay open in the background for days: check again on return.
      document.addEventListener("visibilitychange", () => {
        if (document.visibilityState !== "visible" || Date.now() - lastCheck < FOREGROUND_CHECK_MS) {
          return;
        }
        lastCheck = Date.now();
        // Offline or server down: keep running the current version, silently.
        registration.update().catch(() => {});
      });
    },
  });
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** Reloads once into a newly installed version as soon as `canReload` is true. */
export function useReloadForUpdateWhen(canReload: boolean) {
  const pending = useSyncExternalStore(
    subscribe,
    () => reloadPending,
    () => false,
  );

  useEffect(() => {
    if (!pending || !canReload || reloading) {
      return;
    }
    reloading = true;
    window.location.reload();
  }, [canReload, pending]);
}
