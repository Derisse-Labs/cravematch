import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "./index.css";

import { CraveMatchApp } from "@/components/crave-match-app";

// iOS Safari only applies :active press states when a touch listener exists.
document.addEventListener("touchstart", () => {}, { passive: true });

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <CraveMatchApp />
  </StrictMode>,
);
