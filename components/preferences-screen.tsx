import { useEffect, useState } from "react";

import { BottomBar } from "@/components/bottom-bar";
import { Button } from "@/components/button";
import { ShareCodeButton } from "@/components/share-code-button";
import { RoomPlate, TopBar } from "@/components/top-bar";

type PreferencesScreenProps = {
  roomCode: string;
  isLoading: boolean;
  initialPrompt: string;
  onContinue: (prompt: string) => Promise<void>;
  onSkip: () => Promise<void>;
  onLeaveRoom: () => void;
};

const MAX_LENGTH = 140;
const SUGGESTIONS = ["cheap", "close", "top rated", "cozy", "date night"];

const suggestionPattern = (suggestion: string, flags = "i") => new RegExp(`\\b${suggestion}\\b`, flags);

function hasSuggestion(prompt: string, suggestion: string) {
  return suggestionPattern(suggestion).test(prompt);
}

/** Remove a suggestion's words and tidy the commas and spaces it leaves behind. */
function removeSuggestion(prompt: string, suggestion: string) {
  return prompt
    .replace(suggestionPattern(suggestion, "gi"), "")
    .replace(/\s*,(\s*,)+/g, ",")
    .replace(/\s+,/g, ",")
    .replace(/\s{2,}/g, " ")
    .replace(/^[\s,]+|[\s,]+$/g, "");
}

function appendSuggestion(prompt: string, suggestion: string) {
  const trimmed = prompt.trim();
  return (trimmed ? `${trimmed}, ${suggestion}` : suggestion).slice(0, MAX_LENGTH);
}

export function PreferencesScreen({
  roomCode,
  isLoading,
  initialPrompt,
  onContinue,
  onSkip,
  onLeaveRoom,
}: PreferencesScreenProps) {
  const [prompt, setPrompt] = useState(initialPrompt);

  useEffect(() => {
    setPrompt(initialPrompt);
  }, [initialPrompt]);

  return (
    <>
      <TopBar onClose={onLeaveRoom} />

      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pb-4">
        <div className="flex items-center justify-between gap-3">
          <h1 className="flex items-center gap-2.5 text-[34px] font-bold leading-[41px] tracking-[-0.01em]">
            Room <RoomPlate code={roomCode} size="lg" />
          </h1>
          <ShareCodeButton roomCode={roomCode} />
        </div>
        <p className="mt-1 text-[17px] leading-[22px] text-label-secondary">
          Send this code to the other phone.
        </p>

        <label className="mt-8 block text-[20px] font-semibold leading-[25px]" htmlFor="place-prompt">
          What are you in the mood for?
        </label>
        <p className="mt-0.5 text-[15px] text-label-secondary">Used to rank places once you match.</p>

        <div className="mt-3 rounded-[12px] bg-surface ring-[0.5px] ring-separator focus-within:ring-2 focus-within:ring-label">
          <textarea
            className="block min-h-28 w-full resize-none bg-transparent px-4 pt-3 text-[17px] leading-[22px] text-label outline-none placeholder:text-label-secondary"
            enterKeyHint="done"
            id="place-prompt"
            maxLength={MAX_LENGTH}
            onChange={(event) => setPrompt(event.target.value)}
            placeholder="Cheap and close, or somewhere cozy"
            value={prompt}
          />
          <p className="px-4 pb-2 text-right text-[13px] tabular-nums text-label-secondary">
            {prompt.length}/{MAX_LENGTH}
          </p>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {SUGGESTIONS.map((suggestion) => {
            const selected = hasSuggestion(prompt, suggestion);
            return (
              <button
                key={suggestion}
                aria-pressed={selected}
                className={`relative after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] h-9 rounded-full px-3.5 text-[15px] font-medium transition-opacity active:opacity-60 active:duration-0 ${
                  selected ? "bg-label text-bg" : "bg-fill text-label"
                }`}
                onClick={() =>
                  setPrompt((current) =>
                    hasSuggestion(current, suggestion)
                      ? removeSuggestion(current, suggestion)
                      : appendSuggestion(current, suggestion),
                  )
                }
                type="button"
              >
                {suggestion}
              </button>
            );
          })}
        </div>
      </div>

      <BottomBar>
        <Button disabled={isLoading} onClick={() => void onContinue(prompt)}>
          {isLoading ? "Saving…" : "Continue"}
        </Button>
        <Button disabled={isLoading} onClick={() => void onSkip()} variant="plain">
          Skip
        </Button>
      </BottomBar>
    </>
  );
}
