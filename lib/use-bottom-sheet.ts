import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { CSSProperties, HTMLAttributes, PointerEvent as ReactPointerEvent } from "react";

import { usePrefersReducedMotion } from "@/lib/use-reduced-motion";

export type SheetSnap = "half" | "full";

const HALF_VISIBLE = 0.5; // share of the container the sheet covers at the half snap
const DRAG_SLOP = 6; // px before a press becomes a drag (so taps still reach rows)
const FLICK_VELOCITY = 0.4; // px/ms
const SNAP_EASING = "cubic-bezier(0.22, 1, 0.36, 1)";

type DragState = {
  pointerId: number;
  startX: number;
  startY: number;
  startTranslate: number;
  active: boolean;
  lastY: number;
  lastT: number;
  velocity: number;
};

/**
 * A two-snap bottom sheet driven by pointer events and a CSS transform. The sheet is as tall as
 * its content (capped by CSS), so "full" never opens onto empty space.
 */
export function useBottomSheet() {
  const reducedMotion = usePrefersReducedMotion();
  const containerRef = useRef<HTMLDivElement>(null);
  const sheetRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLUListElement>(null);
  const dragRef = useRef<DragState | null>(null);
  const suppressClickRef = useRef(false);

  const [sizes, setSizes] = useState({ container: 0, sheet: 0 });
  const [requestedSnap, setSnap] = useState<SheetSnap>("half");
  const [dragTranslate, setDragTranslate] = useState<number | null>(null);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const sheet = sheetRef.current;
    if (!container || !sheet) {
      return;
    }

    const measure = () => setSizes({ container: container.clientHeight, sheet: sheet.offsetHeight });
    measure();

    const observer = new ResizeObserver(measure);
    observer.observe(container);
    observer.observe(sheet);
    return () => observer.disconnect();
  }, []);

  const halfTranslate = Math.max(0, sizes.sheet - sizes.container * HALF_VISIBLE);
  // When everything already fits at half there is nothing to expand to.
  const canExpand = halfTranslate > 0;
  const snap: SheetSnap = canExpand ? requestedSnap : "half";
  const restTranslate = snap === "full" ? 0 : halfTranslate;

  // The list only scrolls at full: collapsing must bring its top rows back into view.
  useEffect(() => {
    if (snap === "half" && listRef.current) {
      listRef.current.scrollTop = 0;
    }
  }, [snap]);
  const translate = dragTranslate ?? restTranslate;

  const onPointerDown = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      if (dragRef.current) {
        return;
      }

      suppressClickRef.current = false;
      dragRef.current = {
        pointerId: event.pointerId,
        startX: event.clientX,
        startY: event.clientY,
        startTranslate: restTranslate,
        active: false,
        lastY: event.clientY,
        lastT: event.timeStamp,
        velocity: 0,
      };
    },
    [restTranslate],
  );

  const onPointerMove = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) {
        return;
      }

      const dy = event.clientY - drag.startY;

      if (!drag.active) {
        if (Math.abs(dy) < DRAG_SLOP || Math.abs(dy) < Math.abs(event.clientX - drag.startX)) {
          return;
        }
        drag.active = true;
        event.currentTarget.setPointerCapture(event.pointerId);
      }

      const elapsed = event.timeStamp - drag.lastT;
      if (elapsed > 0) {
        drag.velocity = (event.clientY - drag.lastY) / elapsed;
      }
      drag.lastY = event.clientY;
      drag.lastT = event.timeStamp;

      // Resist dragging past either snap point.
      const raw = drag.startTranslate + dy;
      const next = raw < 0 ? raw * 0.25 : raw > halfTranslate ? halfTranslate + (raw - halfTranslate) * 0.35 : raw;
      setDragTranslate(next);
    },
    [halfTranslate],
  );

  const onPointerEnd = useCallback(
    (event: ReactPointerEvent<HTMLElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== event.pointerId) {
        return;
      }

      dragRef.current = null;

      if (!drag.active) {
        return;
      }

      suppressClickRef.current = true;
      const current = drag.startTranslate + (event.clientY - drag.startY);
      const velocity = event.type === "pointercancel" ? 0 : drag.velocity;

      if (!canExpand) {
        setSnap("half");
      } else if (velocity <= -FLICK_VELOCITY) {
        setSnap("full");
      } else if (velocity >= FLICK_VELOCITY) {
        setSnap("half");
      } else {
        setSnap(current < halfTranslate / 2 ? "full" : "half");
      }
      setDragTranslate(null);
    },
    [canExpand, halfTranslate],
  );

  const dragHandlers: HTMLAttributes<HTMLElement> = {
    onPointerDown,
    onPointerMove,
    onPointerUp: onPointerEnd,
    onPointerCancel: onPointerEnd,
  };

  const toggle = useCallback(() => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      return;
    }
    if (canExpand) {
      setSnap(snap === "full" ? "half" : "full");
    }
  }, [canExpand, snap]);

  const sheetStyle: CSSProperties = {
    transform: `translate3d(0, ${translate}px, 0)`,
    transition: dragTranslate !== null || reducedMotion ? "none" : `transform 420ms ${SNAP_EASING}`,
    // Hide the sheet until it has been measured so it does not flash at full height.
    visibility: sizes.sheet > 0 ? "visible" : "hidden",
  };

  // Where the sheet's top edge rests at the half snap, so content above it can centre in what stays visible.
  const halfTop = sizes.container > 0 ? sizes.container - (sizes.sheet - halfTranslate) : null;

  return {
    containerRef,
    sheetRef,
    listRef,
    snap,
    sheetStyle,
    dragHandlers,
    toggle,
    halfTop,
    canExpand,
    isDragging: dragTranslate !== null,
  };
}
