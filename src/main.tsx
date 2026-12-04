import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

import "@fontsource-variable/plus-jakarta-sans";
import "./index.css";

import { CraveMatchApp } from "@/components/crave-match-app";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <CraveMatchApp />
  </StrictMode>,
);
