import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./index.css";

import { CraveMatchApp } from "@/components/crave-match-app";
import { startAppUpdates } from "@/lib/app-update";

// iOS Safari only applies :active press states when a touch listener exists.
document.addEventListener("touchstart", () => {}, { passive: true });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <CraveMatchApp />
  </StrictMode>,
);

// Launch splash (index.html): keep it until ~700 ms after navigation so a fast load
// does not flash it, then fade it out once the first frame of the app has painted.
const SPLASH_MIN_MS = 700;

function hideSplash() {
  const splash = document.getElementById("splash");
  if (!splash) {
    return;
  }

  window.setTimeout(
    () => {
      splash.classList.add("is-leaving");
      const remove = () => splash.remove();
      splash.addEventListener("transitionend", remove, { once: true });
      window.setTimeout(remove, 400); // reduced motion has no transition to wait for
    },
    Math.max(0, SPLASH_MIN_MS - performance.now()),
  );
}

requestAnimationFrame(() => requestAnimationFrame(hideSplash));

startAppUpdates();
