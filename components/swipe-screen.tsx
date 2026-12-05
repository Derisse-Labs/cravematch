import { Button } from "@/components/button";
import { HeartIcon, CloseIcon } from "@/components/icons";
import { SwipeCard } from "@/components/swipe-card";
import { SwipeFeedback } from "@/components/swipe-feedback";
import { RoomPlate, TopBar } from "@/components/top-bar";
import type { DeckStatus } from "@/lib/deck";
import type { SwipeGesture } from "@/lib/use-swipe-gesture";
import type { FoodItem, Role } from "@/lib/types";

type SwipeScreenProps = {
  roomCode: string;
  role: Role | null;
  currentFood: FoodItem | null;
  deckStatus: DeckStatus;
  nextFood?: FoodItem;
  gesture: SwipeGesture;
  onLeaveRoom: () => void;
  onRestart: () => void;
  onRetryDeck: () => void;
};

// The button on the side the card is dragged toward swells with the drag.
export function SwipeScreen({
  roomCode,
  role,
  currentFood,
  deckStatus,
  nextFood,
  gesture,
  onLeaveRoom,
  onRestart,
  onRetryDeck,
}: SwipeScreenProps) {
  const topBar = (
    <TopBar
      onClose={onLeaveRoom}
      subtitle={role === "A" ? "Host" : role === "B" ? "Guest" : undefined}
      title={<RoomPlate code={roomCode} srLabel />}
    />
  );

  // A room opened from a link on a first, uncached start waits for the deck (spec 0007).
  if (deckStatus !== "ready") {
    return (
      <>
        {topBar}
        <DeckPending failed={deckStatus === "error"} onRetry={onRetryDeck} />
      </>
    );
  }

  if (!currentFood) {
    return (
      <>
        {topBar}
        <EndOfDeck onRestart={onRestart} />
      </>
    );
  }

  // Keyed by food id so the back card's element (and loaded image) becomes the top card.
  const stack = nextFood && nextFood.id !== currentFood.id ? [nextFood, currentFood] : [currentFood];

  return (
    <>
      {topBar}

      <div className="flex min-h-0 flex-1 items-center px-3 pb-5 pt-2">
        <div className="relative h-full max-h-[540px] w-full">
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
          {gesture.feedback ? (
            <SwipeFeedback key={gesture.feedback.key} direction={gesture.feedback.direction} />
          ) : null}
        </div>
      </div>

      <div className="flex shrink-0 items-center justify-center gap-8 pb-[max(24px,env(safe-area-inset-bottom))]">
        <button
          aria-label="Skip"
          className="flex h-16 w-16 items-center justify-center rounded-full bg-surface text-label shadow-[0_2px_10px_rgba(0,0,0,0.12)] ring-[0.5px] ring-separator transition-transform duration-200 active:scale-90 active:duration-75"
          onClick={gesture.triggerSkip}
          style={{ transform: `scale(${1 + 0.12 * Math.max(0, -gesture.progress)})` }}
          type="button"
        >
          <CloseIcon className="h-6 w-6" />
        </button>
        <button
          aria-label="Like"
          className="flex h-16 w-16 items-center justify-center rounded-full bg-accent text-on-accent shadow-[0_2px_10px_rgba(0,0,0,0.16)] transition-transform duration-200 active:scale-90 active:duration-75"
          onClick={gesture.triggerLike}
          style={{ transform: `scale(${1 + 0.12 * Math.max(0, gesture.progress)})` }}
          type="button"
        >
          <HeartIcon />
        </button>
      </div>
    </>
  );
}

function DeckPending({ failed, onRetry }: { failed: boolean; onRetry: () => void }) {
  return (
    <>
      <div className="flex min-h-0 flex-1 items-center px-3 pb-5 pt-2">
        <div
          className={`flex h-full max-h-[540px] w-full flex-col items-center justify-center rounded-[22px] bg-fill px-8 text-center ${
            failed ? "" : "animate-pulse"
          }`}
          role={failed ? "alert" : "status"}
        >
          <p className="text-[17px] leading-[22px] text-label-secondary [text-wrap:balance]">
            {failed ? "Couldn't load the menu. Check your connection and try again." : "Loading the menu…"}
          </p>
        </div>
      </div>

      {failed ? (
        <div className="shrink-0 px-4 pb-[max(24px,env(safe-area-inset-bottom))]">
          <Button onClick={onRetry}>Try again</Button>
        </div>
      ) : null}
    </>
  );
}

/** Spec 0002: after the last dish the deck stops; the room keeps listening for a match. */
function EndOfDeck({ onRestart }: { onRestart: () => void }) {
  return (
    <>
      <div className="flex min-h-0 flex-1 items-center px-3 pb-5 pt-2">
        <div className="anim-card-in flex h-full max-h-[540px] w-full flex-col items-center justify-center rounded-[22px] bg-surface px-8 text-center ring-[0.5px] ring-separator">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-fill text-accent-text">
            <HeartIcon />
          </span>
          <h2 className="mt-5 text-[22px] font-bold leading-7 [text-wrap:balance]">That&apos;s every dish.</h2>
          <p className="mt-2 text-[17px] leading-[22px] text-label-secondary [text-wrap:balance]">
            No match yet. If your partner likes one of your picks, the match shows up here.
          </p>
        </div>
      </div>

      <div className="shrink-0 px-4 pb-[max(24px,env(safe-area-inset-bottom))]">
        <Button onClick={onRestart}>Start over</Button>
      </div>
    </>
  );
}
