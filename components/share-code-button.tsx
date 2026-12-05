import { useEffect, useState } from "react";

import { CheckIcon, ShareIcon } from "@/components/icons";
import { shareRoomCode } from "@/lib/share";

export function ShareCodeButton({ roomCode }: { roomCode: string }) {
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) {
      return;
    }
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  const handleShare = async () => {
    const result = await shareRoomCode(roomCode);
    setCopied(result === "copied");
  };

  return (
    <button
      aria-label={copied ? "Link copied" : "Share room link"}
      className="relative after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] inline-flex h-9 items-center gap-1.5 rounded-full bg-fill px-3.5 text-[15px] font-semibold text-label transition-opacity active:opacity-60 active:duration-0"
      onClick={() => void handleShare()}
      type="button"
    >
      {copied ? <CheckIcon /> : <ShareIcon />}
      <span aria-live="polite">{copied ? "Copied" : "Share"}</span>
    </button>
  );
}
