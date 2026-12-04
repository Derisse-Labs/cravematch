import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, HTMLAttributes, PointerEvent as ReactPointerEvent } from "react";

import { haptic } from "@/lib/haptics";
import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";

type SwipeGestureOptions = {
  onLike: () => void | Promise<void>;
  onSkip: () => void | Promise<void>;
  disabled?: boolean;
};

type SwipeDirection = "left" | "right";
type Phase = "idle" | "dragging" | "returning" | "flying";
type Point = { x: number; y: number };
type Sample = { x: number; t: number };

const SWIPE_THRESHOLD = 110; // px of horizontal travel that commits a swipe
const FLICK_VELOCITY = 0.55; // px/ms; a faster release commits even below the threshold
const FLICK_MIN_DISTANCE = 24;
const RETURN_MS = 460;
const SPRING_EASING = "cubic-bezier(0.18, 0.89, 0.32, 1.22)";
const FLY_EASING = "cubic-bezier(0.25, 0.6, 0.35, 1)";
// A button press throws the card from rest: start gently so the motion reads, then accelerate away.
const THROW_EASING = "cubic-bezier(0.3, 0.05, 0.7, 0.55)";
const THROW_MS = 420;
const THROW_LIFT = -56;
const SAMPLE_WINDOW_MS = 90;
const BACK_SCALE = 0.92;
const REST: Point = { x: 0, y: 0 };

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function releaseVelocity(samples: Sample[]) {
  if (samples.length < 2) {
    return 0;
  }

  const first = samples[0];
  const last = samples[samples.length - 1];
  const elapsed = last.t - first.t;

  return elapsed > 0 ? (last.x - first.x) / elapsed : 0;
}

export function useSwipeGesture({ onLike, onSkip, disabled = false }: SwipeGestureOptions) {
  const reducedMotion = usePrefersReducedMotion();
  const [offset, setOffset] = useState<Point>(REST);
  const [phase, setPhase] = useState<Phase>("idle");
  const [fly, setFly] = useState({ ms: 260, easing: FLY_EASING });
  // Bumped on every like/skip so the feedback overlay can replay its animation.
  const [feedback, setFeedback] = useState<{ direction: SwipeDirection; key: number } | null>(null);

  const offsetRef = useRef<Point>(REST);
  const phaseRef = useRef<Phase>("idle");
  const startRef = useRef<Point>(REST);
  const samplesRef = useRef<Sample[]>([]);
  const pointerIdRef = useRef<number | null>(null);
  const timerRef = useRef<number | undefined>(undefined);

  const update = useCallback((nextPhase: Phase, nextOffset: Point) => {
    phaseRef.current = nextPhase;
    offsetRef.current = nextOffset;
    setPhase(nextPhase);
    setOffset(nextOffset);
  }, []);

  useEffect(() => () => window.clearTimeout(timerRef.current), []);

  const finishSwipe = useCallback(
    (direction: SwipeDirection, velocity = 0, source: "gesture" | "button" = "gesture") => {
      if (disabled || phaseRef.current === "flying") {
        return;
      }

      window.clearTimeout(timerRef.current);
      const callback = direction === "right" ? onLike : onSkip;
      haptic("tap");
      setFeedback((previous) => ({ direction, key: (previous?.key ?? 0) + 1 }));

      if (reducedMotion) {
        update("idle", REST);
        void callback();
        return;
      }

      const sign = direction === "right" ? 1 : -1;
      const from = offsetRef.current;
      const targetX = sign * Math.max(window.innerWidth, 430) * 1.25;

      let target: Point;
      let motion: { ms: number; easing: string };
      if (source === "button") {
        target = { x: targetX, y: THROW_LIFT };
        motion = { ms: THROW_MS, easing: THROW_EASING };
      } else {
        // Keep the drag's direction of travel and its speed.
        const slope = Math.abs(from.x) > 12 ? from.y / Math.abs(from.x) : 0;
        target = { x: targetX, y: clamp(from.y + slope * Math.abs(targetX - from.x) * 0.6, -320, 320) };
        const speed = Math.max(Math.abs(velocity), 1.6);
        motion = { ms: clamp(Math.abs(targetX - from.x) / speed, 200, 340), easing: FLY_EASING };
      }

      setFly(motion);
      update("flying", target);

      timerRef.current = window.setTimeout(() => {
        // Reset and advance in the same batch so the next card never renders off-screen.
        update("idle", REST);
        void callback();
      }, motion.ms);
    },
    [disabled, onLike, onSkip, reducedMotion, update],
  );

  const springBack = useCallback(() => {
    if (reducedMotion) {
      update("idle", REST);
      return;
    }

    update("returning", REST);
    timerRef.current = window.setTimeout(() => {
      if (phaseRef.current === "returning") {
        update("idle", REST);
      }
    }, RETURN_MS);
  }, [reducedMotion, update]);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (disabled || phaseRef.current === "flying" || pointerIdRef.current !== null) {
        return;
      }

      window.clearTimeout(timerRef.current);
      event.currentTarget.setPointerCapture(event.pointerId);
      pointerIdRef.current = event.pointerId;

      // Pick the card up from where it is (it may still be springing back).
      const current = offsetRef.current;
      startRef.current = { x: event.clientX - current.x, y: event.clientY - current.y / 0.35 };
      samplesRef.current = [{ x: event.clientX, t: event.timeStamp }];
      update("dragging", current);
    },
    [disabled, update],
  );

  const onPointerMove = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (pointerIdRef.current !== event.pointerId || phaseRef.current !== "dragging") {
      return;
    }

    const samples = samplesRef.current;
    samples.push({ x: event.clientX, t: event.timeStamp });
    while (samples.length > 2 && event.timeStamp - samples[0].t > SAMPLE_WINDOW_MS) {
      samples.shift();
    }

    const next = {
      x: event.clientX - startRef.current.x,
      // Vertical travel follows the finger with resistance.
      y: (event.clientY - startRef.current.y) * 0.35,
    };
    offsetRef.current = next;
    setOffset(next);
  }, []);

  const onPointerEnd = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (pointerIdRef.current !== event.pointerId) {
        return;
      }

      pointerIdRef.current = null;

      if (phaseRef.current !== "dragging") {
        return;
      }

      const { x } = offsetRef.current;
      const velocity = event.type === "pointercancel" ? 0 : releaseVelocity(samplesRef.current);
      const flicked =
        Math.abs(velocity) >= FLICK_VELOCITY &&
        Math.abs(x) >= FLICK_MIN_DISTANCE &&
        Math.sign(velocity) === Math.sign(x);

      if (x >= SWIPE_THRESHOLD || (flicked && x > 0)) {
        finishSwipe("right", velocity);
      } else if (x <= -SWIPE_THRESHOLD || (flicked && x < 0)) {
        finishSwipe("left", velocity);
      } else {
        springBack();
      }
    },
    [finishSwipe, springBack],
  );

  const pointerHandlers = useMemo<HTMLAttributes<HTMLDivElement>>(
    () => ({
      onPointerDown,
      onPointerMove,
      onPointerUp: onPointerEnd,
      onPointerCancel: onPointerEnd,
    }),
    [onPointerDown, onPointerEnd, onPointerMove],
  );

  // -1 (fully toward skip) .. 1 (fully toward like)
  const progress = clamp(offset.x / SWIPE_THRESHOLD, -1, 1);
  const lift = Math.abs(progress);

  const transition =
    phase === "flying" ? `${fly.ms}ms ${fly.easing}` : phase === "returning" ? `${RETURN_MS}ms ${SPRING_EASING}` : "";

  const cardStyle: CSSProperties = {
    transform: `translate3d(${offset.x}px, ${offset.y}px, 0) rotate(${clamp(offset.x / 22, -16, 16)}deg)`,
    transformOrigin: "50% 100%",
    transition: transition ? `transform ${transition}` : "none",
    touchAction: "none",
    cursor: phase === "dragging" ? "grabbing" : "grab",
    willChange: "transform",
  };

  const backCardStyle: CSSProperties = {
    transform: `scale(${BACK_SCALE + (1 - BACK_SCALE) * lift})`,
    transformOrigin: "50% 50%",
    transition: transition ? `transform ${transition}` : "none",
  };

  const stampOpacity = (value: number) => clamp((value * SWIPE_THRESHOLD - 16) / (SWIPE_THRESHOLD - 16), 0, 1);
  const stampTransition = phase === "dragging" ? "none" : "opacity 180ms ease-out";
  const likeStampStyle: CSSProperties = { opacity: stampOpacity(progress), transition: stampTransition };
  const nopeStampStyle: CSSProperties = { opacity: stampOpacity(-progress), transition: stampTransition };

  const triggerLike = useCallback(() => finishSwipe("right", 0, "button"), [finishSwipe]);
  const triggerSkip = useCallback(() => finishSwipe("left", 0, "button"), [finishSwipe]);

  return {
    feedback,
    progress,
    cardStyle,
    backCardStyle,
    likeStampStyle,
    nopeStampStyle,
    pointerHandlers,
    triggerLike,
    triggerSkip,
  };
}

export type SwipeGesture = ReturnType<typeof useSwipeGesture>;
