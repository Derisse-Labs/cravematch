import type { ReactNode } from "react";

export function BottomBar({ children }: { children: ReactNode }) {
  return (
    <div className="shrink-0 space-y-1 px-4 pb-[max(16px,env(safe-area-inset-bottom))] pt-3">{children}</div>
  );
}
