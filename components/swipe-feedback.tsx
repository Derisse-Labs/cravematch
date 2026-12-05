import type { CSSProperties } from "react";

import { HeartIcon } from "@/components/icons";

type SwipeFeedbackProps = { direction: "left" | "right" };

// A pinch of herbs tossed out of the heart: alternating near and far, dark and light leaves.
const LEAVES = Array.from({ length: 8 }, (_, index) => {
  const angle = (index / 8) * Math.PI * 2 + (index % 2 ? 0.3 : 0);
  const distance = index % 2 ? 122 : 98;
  return {
    dx: Math.cos(angle) * distance,
    dy: Math.sin(angle) * distance,
    spin: (index % 2 ? 1 : -1) * (120 + index * 18),
    tilt: (angle * 180) / Math.PI + 90,
    light: index % 2 === 1,
  };
});

/** One-shot confirmation shown over the card stack after a like or a skip. */
export function SwipeFeedback({ direction }: SwipeFeedbackProps) {
  const isLike = direction === "right";

  return (
    <div
      aria-hidden="true"
      className={`swipe-feedback pointer-events-none absolute inset-0 z-20 flex items-center justify-center ${
        isLike ? "swipe-feedback-like" : "swipe-feedback-skip"
      }`}
    >
      <div className="relative h-28 w-28">{isLike ? <LikeBurst /> : <SkipCross />}</div>
    </div>
  );
}

function LikeBurst() {
  return (
    <>
      <span className="fb-ring absolute inset-0 rounded-full border-[3px] border-white shadow-[0_0_0_1px_rgba(0,0,0,0.08),0_4px_14px_rgba(0,0,0,0.18)]" />
      {LEAVES.map((leaf, index) => (
        <svg
          key={index}
          className="fb-leaf absolute left-1/2 top-1/2 -ml-3.5 -mt-3.5 h-7 w-7 overflow-visible drop-shadow-[0_2px_3px_rgba(0,0,0,0.25)]"
          style={
            {
              "--dx": `${leaf.dx}px`,
              "--dy": `${leaf.dy}px`,
              "--tilt": `${leaf.tilt}deg`,
              "--spin": `${leaf.spin}deg`,
            } as CSSProperties
          }
          viewBox="-10 -10 20 20"
        >
          <path
            d="M0 -9 C5.5 -5 5.5 4 0 9 C-5.5 4 -5.5 -5 0 -9Z"
            fill={leaf.light ? "color-mix(in srgb, var(--color-accent) 55%, white)" : "var(--color-accent)"}
            stroke="white"
            strokeWidth="1.6"
            paintOrder="stroke"
          />
          <path d="M0 -6.5 V7" stroke="white" strokeLinecap="round" strokeOpacity="0.55" strokeWidth="0.9" />
        </svg>
      ))}
      <span className="fb-badge absolute inset-0 flex items-center justify-center rounded-full bg-accent text-on-accent shadow-[0_8px_24px_rgba(0,0,0,0.22)]">
        {/* Inset white rule, the same enamel-plate detail as the room code. */}
        <span className="absolute inset-[5px] rounded-full border-[1.5px] border-white/70" />
        <HeartIcon className="fb-heart h-14 w-14" />
      </span>
    </>
  );
}

// A chopstick lying along the x axis: thick squared end on the left, tapering to a rounded tip.
const CHOPSTICK = "M-36 -3.2 L30 -1.5 Q34 -1.4 34 0 Q34 1.4 30 1.5 L-36 3.2 Z";

function SkipCross() {
  return (
    <span className="fb-badge absolute inset-0 flex items-center justify-center rounded-full bg-surface text-label shadow-[0_8px_24px_rgba(0,0,0,0.22)] ring-[0.5px] ring-separator">
      <span className="absolute inset-[5px] rounded-full border-[1.5px] border-separator" />
      <svg className="h-[76px] w-[76px] overflow-visible" viewBox="-40 -40 80 80">
        {[45, -45].map((angle, index) => (
          <g key={angle} className="fb-stick" style={{ "--r": `${angle}deg`, animationDelay: `${index * 90}ms` } as CSSProperties}>
            <path d={CHOPSTICK} fill="currentColor" />
            {/* Lacquered band at the grip end. */}
            <path d="M-36 -3.2 L-24 -2.9 L-24 2.9 L-36 3.2 Z" fill="var(--color-label-secondary)" />
          </g>
        ))}
      </svg>
    </span>
  );
}
