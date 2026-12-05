import type { CSSProperties, HTMLAttributes } from "react";

import { sizedImage } from "@/lib/image-url";
import type { FoodItem } from "@/lib/types";

type SwipeCardProps = {
  food: FoodItem;
  style: CSSProperties;
  isTop: boolean;
  pointerHandlers?: HTMLAttributes<HTMLDivElement>;
  likeStampStyle?: CSSProperties;
  nopeStampStyle?: CSSProperties;
  likeTintStyle?: CSSProperties;
  nopeTintStyle?: CSSProperties;
};

export function SwipeCard({ food, style, isTop, pointerHandlers, likeStampStyle, nopeStampStyle, likeTintStyle, nopeTintStyle }: SwipeCardProps) {
  const credit = food.photoCredit;

  return (
    <div
      aria-hidden={!isTop}
      data-no-pull
      className={`absolute inset-0 select-none overflow-hidden rounded-[22px] bg-fill shadow-[0_10px_30px_rgba(0,0,0,0.14)] ${
        isTop ? "z-10" : "anim-card-in pointer-events-none"
      }`}
      style={style}
      {...(isTop ? pointerHandlers : undefined)}
    >
      <img
        alt={isTop ? food.name : ""}
        className="pointer-events-none h-full w-full object-cover"
        draggable={false}
        {...sizedImage(food.image, 440, 640)}
      />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/70 to-transparent" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 p-5 text-white">
        <h2 className="text-[28px] font-bold leading-[34px]">
          {food.name} <span className="font-normal">{food.emoji}</span>
        </h2>
        {credit ? (
          <p className="mt-0.5 truncate text-[11px] leading-[13px] text-white/70">
            Photo: {credit.author} · {credit.license}
          </p>
        ) : null}
      </div>

      {isTop ? (
        <>
          <span
            className="pointer-events-none absolute left-5 top-6 -rotate-12 rounded-[10px] bg-accent px-3 py-1 text-[26px] font-bold text-on-accent"
            style={likeStampStyle}
          >
            Like
          </span>
          <span
            className="pointer-events-none absolute right-5 top-6 rotate-12 rounded-[10px] bg-white px-3 py-1 text-[26px] font-bold text-black"
            style={nopeStampStyle}
          >
            Nope
          </span>
        </>
      ) : (
        <>
          <span className="pointer-events-none absolute inset-0 bg-accent/55" style={likeTintStyle} />
          <span className="pointer-events-none absolute inset-0 bg-white/55" style={nopeTintStyle} />
        </>
      )}
    </div>
  );
}
