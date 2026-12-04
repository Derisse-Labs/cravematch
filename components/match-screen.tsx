import { useEffect, useRef } from "react";

import confetti from "canvas-confetti";

import { BottomBar } from "@/components/bottom-bar";
import { Button } from "@/components/button";
import { TopBar } from "@/components/top-bar";
import { haptic } from "@/lib/haptics";
import { sizedImage } from "@/lib/image-url";
import type { FoodItem } from "@/lib/types";

type MatchScreenProps = {
  food: FoodItem;
  onLeaveRoom: () => void;
  onSeePlaces: () => void;
};

const CONFETTI_COLORS = ["#1f6b45", "#66cf92", "#9aa39c", "#cfd5cf"];

export function MatchScreen({ food, onLeaveRoom, onSeePlaces }: MatchScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    haptic("success");
    const canvas = canvasRef.current;
    if (!canvas) {
      return;
    }

    // Own canvas, layered under the text, so the burst never covers the headline.
    const burst = confetti.create(canvas, { resize: true, disableForReducedMotion: true });
    const timer = window.setTimeout(() => {
      void burst({
        particleCount: 70,
        spread: 70,
        startVelocity: 34,
        gravity: 1.1,
        ticks: 160,
        scalar: 0.9,
        origin: { y: 0.55 },
        colors: CONFETTI_COLORS,
      });
    }, 180);

    return () => {
      window.clearTimeout(timer);
      burst.reset();
    };
  }, []);

  return (
    <>
      <canvas ref={canvasRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />

      <TopBar onClose={onLeaveRoom} />

      <div className="relative flex min-h-0 flex-1 flex-col items-center justify-center overflow-y-auto overscroll-contain px-6 text-center">
        <h1 className="text-[34px] font-bold leading-[41px] tracking-[-0.01em]">It&apos;s a match</h1>
        <p className="mt-1 text-[17px] text-label-secondary">You both liked this one.</p>

        <img
          alt=""
          className="mt-7 aspect-square w-full max-w-[300px] rounded-[24px] bg-fill object-cover shadow-[0_10px_30px_rgba(0,0,0,0.14)]"
          draggable={false}
          {...sizedImage(food.image, 300, 300)}
        />

        <p className="mt-6 text-[28px] font-bold leading-[34px]">
          {food.name} <span className="font-normal">{food.emoji}</span>
        </p>
      </div>

      <BottomBar>
        <Button className="relative" onClick={onSeePlaces}>
          See places
        </Button>
      </BottomBar>
    </>
  );
}
