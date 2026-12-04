import { HeartIcon, CloseIcon } from "@/components/icons";
import { SwipeCard } from "@/components/swipe-card";
import { TopBar } from "@/components/top-bar";
import type { SwipeGesture } from "@/lib/use-swipe-gesture";
import type { FoodItem, Role } from "@/lib/types";

type SwipeScreenProps = {
  roomCode: string;
  role: Role | null;
  currentFood: FoodItem;
  nextFood: FoodItem;
  gesture: SwipeGesture;
  onLeaveRoom: () => void;
};

export function SwipeScreen({ roomCode, role, currentFood, nextFood, gesture, onLeaveRoom }: SwipeScreenProps) {
  // Keyed by food id so the back card's element (and loaded image) becomes the top card.
  const stack = nextFood.id === currentFood.id ? [currentFood] : [nextFood, currentFood];

  return (
    <>
      <TopBar onClose={onLeaveRoom} subtitle={role ? `Player ${role}` : undefined} title={`Room ${roomCode}`} />

      <div className="relative min-h-0 flex-1 px-3 pb-2 pt-1">
        <div className="relative h-full w-full">
          {stack.map((food) => {
            const isTop = food.id === currentFood.id;
            return (
              <SwipeCard
                key={food.id}
                food={food}
                isTop={isTop}
                likeStampStyle={gesture.likeStampStyle}
                nopeStampStyle={gesture.nopeStampStyle}
                pointerHandlers={gesture.pointerHandlers}
                style={isTop ? gesture.cardStyle : gesture.backCardStyle}
              />
            );
          })}
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-center gap-8 pb-[max(20px,env(safe-area-inset-bottom))] pt-4">
        <button
          aria-label="Skip"
          className="flex h-16 w-16 items-center justify-center rounded-full bg-surface text-label shadow-[0_2px_10px_rgba(0,0,0,0.12)] ring-[0.5px] ring-separator transition-transform duration-200 active:scale-90 active:duration-75"
          onClick={gesture.triggerSkip}
          type="button"
        >
          <CloseIcon className="h-6 w-6" />
        </button>
        <button
          aria-label="Like"
          className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-on-accent shadow-[0_2px_10px_rgba(0,0,0,0.16)] transition-transform duration-200 active:scale-90 active:duration-75"
          onClick={gesture.triggerLike}
          type="button"
        >
          <HeartIcon />
        </button>
      </div>
    </>
  );
}
