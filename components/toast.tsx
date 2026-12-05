import { useEffect, useState } from "react";

import { ExclamationIcon } from "@/components/icons";

const AUTO_DISMISS_MS = 5000;

/** Banner just below the top bar, so the room code and Leave stay visible; tap to dismiss, hides itself after a few seconds. */
export function Toast({ message, tone = "error" }: { message: string; tone?: "error" | "info" }) {
  const [dismissed, setDismissed] = useState("");

  useEffect(() => {
    if (!message) {
      return;
    }
    setDismissed("");
    const timer = window.setTimeout(() => setDismissed(message), AUTO_DISMISS_MS);
    return () => window.clearTimeout(timer);
  }, [message]);

  if (!message || dismissed === message) {
    return null;
  }

  return (
    <div className="pointer-events-none absolute inset-x-0 top-0 z-50 px-3 pt-[calc(env(safe-area-inset-top)+56px)]">
      <button
        className="anim-toast pointer-events-auto flex w-full items-center gap-3 rounded-[14px] bg-surface px-4 py-3 text-left text-[15px] leading-snug text-label shadow-[0_6px_24px_rgba(0,0,0,0.16)] ring-[0.5px] ring-separator"
        onClick={() => setDismissed(message)}
        role={tone === "error" ? "alert" : "status"}
        type="button"
      >
        {tone === "error" ? (
          <span className="shrink-0 text-danger">
            <ExclamationIcon />
          </span>
        ) : null}
        {message}
      </button>
    </div>
  );
}
