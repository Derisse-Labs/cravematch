import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";

type PullToRefreshProps = {
  children: ReactNode;
  disabled?: boolean;
  onRefresh: () => Promise<void>;
};

const THRESHOLD = 70; // px of indicator travel that commits a refresh
const MAX_PULL = 110;
const RESISTANCE = 0.5;
const MIN_SPIN_MS = 600;

/** A pull may start only where nothing else wants the drag: not on a card, and not in scrolled content. */
function canPullFrom(target: EventTarget | null, root: HTMLElement) {
  if (!(target instanceof Element) || target.closest("[data-no-pull], textarea, input")) {
    return false;
  }
  for (let node: Element | null = target; node && node !== root; node = node.parentElement) {
    if (node.scrollTop > 0) {
      return false;
    }
  }
  return true;
}

/** Spec 0011: pull down from the top to refresh. The app never scrolls the page, so this is hand-made. */
export function PullToRefresh({ children, disabled = false, onRefresh }: PullToRefreshProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const [pull, setPull] = useState(0);
  const [refreshing, setRefreshing] = useState(false);
  const busyRef = useRef(false);
  const latest = useRef({ disabled, onRefresh });
  latest.current = { disabled, onRefresh };

  useEffect(() => {
    const root = rootRef.current;
    if (!root) {
      return;
    }

    let start: { x: number; y: number } | null = null;
    let distance = 0;

    const reset = () => {
      start = null;
      distance = 0;
      setPull(0);
    };

    const onStart = (event: TouchEvent) => {
      const usable =
        !latest.current.disabled && !busyRef.current && event.touches.length === 1 && canPullFrom(event.target, root);
      start = usable ? { x: event.touches[0].clientX, y: event.touches[0].clientY } : null;
      distance = 0;
    };

    const onMove = (event: TouchEvent) => {
      if (!start) {
        return;
      }
      const dx = event.touches[0].clientX - start.x;
      const dy = event.touches[0].clientY - start.y;
      // Upward or sideways drags belong to someone else.
      if (distance === 0 && (dy <= 0 || Math.abs(dx) > dy)) {
        if (Math.abs(dx) > 8 || dy < -8) {
          start = null;
        }
        return;
      }
      if (event.cancelable) {
        event.preventDefault();
      }
      distance = Math.max(0, Math.min(MAX_PULL, dy * RESISTANCE));
      setPull(distance);
    };

    const onEnd = async (event: TouchEvent) => {
      const commit = event.type === "touchend" && start !== null && distance >= THRESHOLD;
      reset();
      if (!commit) {
        return;
      }
      busyRef.current = true;
      setRefreshing(true);
      try {
        await Promise.all([latest.current.onRefresh(), new Promise((done) => window.setTimeout(done, MIN_SPIN_MS))]);
      } finally {
        busyRef.current = false;
        setRefreshing(false);
      }
    };

    root.addEventListener("touchstart", onStart, { passive: true });
    root.addEventListener("touchmove", onMove, { passive: false });
    root.addEventListener("touchend", onEnd);
    root.addEventListener("touchcancel", onEnd);

    return () => {
      root.removeEventListener("touchstart", onStart);
      root.removeEventListener("touchmove", onMove);
      root.removeEventListener("touchend", onEnd);
      root.removeEventListener("touchcancel", onEnd);
    };
  }, []);

  const shown = refreshing ? THRESHOLD : pull;

  return (
    <div ref={rootRef} className="absolute inset-0">
      {children}
      {shown > 0 ? (
        <div
          aria-label={refreshing ? "Refreshing" : undefined}
          className="pointer-events-none absolute inset-x-0 top-[var(--top-inset)] z-40 flex justify-center"
          role={refreshing ? "status" : undefined}
          style={{ transform: `translateY(${shown - 36}px)`, opacity: Math.min(1, shown / THRESHOLD) }}
        >
          <span className="flex h-9 w-9 items-center justify-center rounded-full bg-surface shadow-[0_2px_10px_rgba(0,0,0,0.18)]">
            <span
              className={`h-4 w-4 rounded-full border-2 border-accent-text border-t-transparent ${refreshing ? "animate-spin" : ""}`}
              style={refreshing ? undefined : { transform: `rotate(${shown * 4}deg)` }}
            />
          </span>
        </div>
      ) : null}
    </div>
  );
}
