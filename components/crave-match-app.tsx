import { useState } from "react";

import { HomeScreen } from "@/components/home-screen";
import { LocationsScreen } from "@/components/locations-screen";
import { MatchScreen } from "@/components/match-screen";
import { PreferencesScreen } from "@/components/preferences-screen";
import { PullToRefresh } from "@/components/pull-to-refresh";
import { SwipeScreen } from "@/components/swipe-screen";
import { Toast } from "@/components/toast";
import { useReloadForUpdateWhen } from "@/lib/app-update";
import { errorCopy } from "@/lib/error-copy";
import type { Step } from "@/lib/types";
import { useRoomSession } from "@/lib/use-room-session";
import { useSwipeGesture } from "@/lib/use-swipe-gesture";

const STEP_ORDER: Record<Step, number> = { home: 0, preferences: 1, swipe: 2, match: 3, result: 4 };

/** Forward steps slide in, the match presents as a modal, going back (leaving) fades. */
function enterAnimation(previous: Step, current: Step) {
  if (previous === current) {
    return "";
  }
  if (current === "match") {
    return "anim-modal";
  }
  return STEP_ORDER[current] > STEP_ORDER[previous] ? "anim-push" : "anim-fade";
}

async function reloadPage() {
  window.location.reload();
  // Keep the spinner up until the page goes away.
  await new Promise(() => {});
}

export function CraveMatchApp() {
  const session = useRoomSession();
  const swipeGesture = useSwipeGesture({
    onLike: session.likeCurrentFood,
    onSkip: session.skipCurrentFood,
    disabled: session.step !== "swipe" || !session.currentFood,
  });

  const error = errorCopy(session.error);

  // A new version reloads the page only on an idle Home: not in a room,
  // not while creating or joining. It does reload over an error: the old version may be the
  // cause (a replaced API key leaves it failing on Home with no other way out).
  useReloadForUpdateWhen(session.step === "home" && !session.isLoading);

  // Remember the step we came from to pick the transition (state adjusted during render).
  const [steps, setSteps] = useState({ current: session.step, previous: session.step });
  if (steps.current !== session.step) {
    setSteps({ current: session.step, previous: steps.current });
  }

  return (
    <div className="flex h-full justify-center">
      <div className="relative h-full w-full max-w-[430px] overflow-hidden bg-bg min-[431px]:border-x-[0.5px] min-[431px]:border-separator">
        <PullToRefresh
          disabled={session.step === "result" || session.isLoading}
          onRefresh={session.step === "home" ? reloadPage : session.refreshRoom}
        >
          <div
            key={session.step}
            className={`absolute inset-0 flex flex-col ${enterAnimation(steps.previous, steps.current)}`}
          >
            {session.step === "home" ? (
              <HomeScreen
                deckStatus={session.deckStatus}
                error={error}
                heroFood={session.heroFood}
                onRetryDeck={session.retryDeck}
                isLoading={session.isLoading}
                joinCode={session.joinCode}
                onCreateRoom={session.createRoomSession}
                onJoinCodeChange={session.updateJoinCode}
                onJoinRoom={session.joinRoomSession}
              />
            ) : null}

            {session.step === "preferences" ? (
              <PreferencesScreen
                initialPrompt={session.placePrompt}
                isLoading={session.isLoading}
                onContinue={session.savePlacePreferences}
                onLeaveRoom={session.leaveRoom}
                onSkip={session.skipPlacePreferences}
                roomCode={session.roomCode}
              />
            ) : null}

            {session.step === "swipe" ? (
              <SwipeScreen
                currentFood={session.currentFood}
                deckStatus={session.deckStatus}
                gesture={swipeGesture}
                nextFood={session.nextFood}
                onLeaveRoom={session.leaveRoom}
                onRestart={session.restartDeck}
                onRetryDeck={session.retryDeck}
                role={session.role}
                roomCode={session.roomCode}
              />
            ) : null}

            {session.step === "match" && session.matchedFood ? (
              <MatchScreen food={session.matchedFood} onLeaveRoom={session.leaveRoom} onSeePlaces={session.showResults} />
            ) : null}

            {session.step === "result" && session.matchedFood ? (
              <LocationsScreen
                food={session.matchedFood}
                onLeaveRoom={session.leaveRoom}
                places={session.rankedPlaces}
                preferenceSummary={session.placePreferenceSummary}
                roomCode={session.roomCode}
              />
            ) : null}
          </div>
        </PullToRefresh>

        {/* Home shows its errors inline; every other screen uses the toast. Errors win over notices. */}
        <Toast
          message={session.step === "home" ? "" : error || session.notice}
          tone={error ? "error" : "info"}
        />
      </div>
    </div>
  );
}
