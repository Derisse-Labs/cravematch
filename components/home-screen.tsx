import { useState } from "react";

import { BottomBar } from "@/components/bottom-bar";
import { Button } from "@/components/button";
import { CodeInput } from "@/components/code-input";
import type { DeckStatus } from "@/lib/deck";
import type { FoodItem } from "@/lib/types";

type HomeScreenProps = {
  deckStatus: DeckStatus;
  heroFood: FoodItem | null;
  onRetryDeck: () => void;
  joinCode: string;
  error: string;
  isLoading: boolean;
  onJoinCodeChange: (value: string) => void;
  onCreateRoom: () => Promise<void>;
  onJoinRoom: () => Promise<void>;
};

export function HomeScreen({
  deckStatus,
  heroFood,
  onRetryDeck,
  joinCode,
  error,
  isLoading,
  onJoinCodeChange,
  onCreateRoom,
  onJoinRoom,
}: HomeScreenProps) {
  // The session has one error string; show it next to whichever action produced it.
  const [lastAction, setLastAction] = useState<"create" | "join" | null>(null);
  const [pending, setPending] = useState<"create" | "join" | null>(null);
  // Rooms need the deck: until it loads, Create and Join stay disabled (spec 0007).
  const deckReady = deckStatus === "ready";
  const canJoin = joinCode.length === 4 && !isLoading && deckReady;

  const run = async (action: "create" | "join") => {
    setLastAction(action);
    setPending(action);
    try {
      await (action === "create" ? onCreateRoom() : onJoinRoom());
    } finally {
      setPending(null);
    }
  };

  // Join failures sit under the code field; anything else (create failed, room expired) by Create.
  const joinError = error && lastAction === "join" ? error : "";
  const createError = error && lastAction !== "join" ? error : "";

  return (
    <>
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain px-4 pt-[calc(env(safe-area-inset-top)+20px)]">
        <h1 className="text-[34px] font-bold leading-[41px] tracking-[-0.01em]">CraveMatch</h1>
        <p className="mt-1 text-balance text-[17px] leading-[22px] text-label-secondary">
          Swipe dishes together. Eat the one you both like.
        </p>

        {heroFood ? (
          <img
            alt={heroFood.name}
            className="mt-5 min-h-[160px] w-full flex-1 rounded-[20px] bg-fill object-cover"
            draggable={false}
            src={heroFood.image}
          />
        ) : (
          <div
            aria-hidden="true"
            className={`mt-5 min-h-[160px] w-full flex-1 rounded-[20px] bg-fill ${deckStatus === "loading" ? "animate-pulse" : ""}`}
          />
        )}

        <section className="mt-7 shrink-0" aria-labelledby="join-heading">
          <h2 className="text-[20px] font-semibold leading-[25px]" id="join-heading">
            Join a room
          </h2>
          <p className="mb-3 mt-0.5 text-[15px] text-label-secondary">Enter the code from the other phone.</p>
          <CodeInput
            invalid={Boolean(joinError)}
            onChange={onJoinCodeChange}
            onSubmit={() => {
              if (canJoin) {
                void run("join");
              }
            }}
            value={joinCode}
          />
          {joinError ? (
            <p className="mt-2 text-[15px] text-danger" role="alert">
              {joinError}
            </p>
          ) : null}
          <Button className="mt-3" disabled={!canJoin} onClick={() => void run("join")} variant="secondary">
            {pending === "join" ? "Joining…" : "Join"}
          </Button>
        </section>
      </div>

      <BottomBar>
        {deckStatus === "error" ? (
          <div className="pb-2 text-center text-[15px] text-danger" role="alert">
            Couldn&apos;t load the menu. Check your connection and{" "}
            <button className="font-semibold underline" onClick={onRetryDeck} type="button">
              try again
            </button>
            .
          </div>
        ) : null}
        {createError ? (
          <p className="pb-2 text-center text-[15px] text-danger" role="alert">
            {createError}
          </p>
        ) : null}
        <Button disabled={isLoading || !deckReady} onClick={() => void run("create")}>
          {pending === "create" ? "Creating…" : "Create room"}
        </Button>
      </BottomBar>
    </>
  );
}
