import { useMemo, useState } from "react";

import { PlaceRow } from "@/components/place-row";
import { CloseButton, CodeChip } from "@/components/top-bar";
import { getEmbeddedMapUrl } from "@/lib/place-map";
import type { FoodItem, RankedFoodPlace } from "@/lib/types";
import { useBottomSheet } from "@/lib/use-bottom-sheet";

type LocationsScreenProps = {
  food: FoodItem;
  roomCode: string;
  places: RankedFoodPlace[];
  preferenceSummary: string;
  onLeaveRoom: () => void;
};

const placeKey = (place: RankedFoodPlace) => `${place.name}__${place.address}`;

export function LocationsScreen({ food, roomCode, places, preferenceSummary, onLeaveRoom }: LocationsScreenProps) {
  const [selectedKey, setSelectedKey] = useState("");
  const sheet = useBottomSheet();

  const selectedPlace = useMemo(
    () => places.find((place) => placeKey(place) === selectedKey) ?? places[0] ?? null,
    [places, selectedKey],
  );
  const mapUrl = selectedPlace ? getEmbeddedMapUrl(selectedPlace) : "";
  const isFull = sheet.snap === "full";

  return (
    <div ref={sheet.containerRef} className="relative min-h-0 flex-1 overflow-hidden">
      {/* Map fills the area above the half-height sheet, so its pin stays visible. */}
      <div className="absolute inset-x-0 top-0 h-[calc(50%+28px)] bg-fill">
        {mapUrl ? (
          <iframe
            className="h-full w-full border-0"
            referrerPolicy="no-referrer-when-downgrade"
            src={mapUrl}
            title={selectedPlace ? `Map of ${selectedPlace.name}` : "Map"}
          />
        ) : null}
      </div>

      <div className="pointer-events-none absolute inset-x-0 top-0 flex items-center justify-between px-2 pt-[calc(env(safe-area-inset-top)+4px)]">
        <div className="pointer-events-auto">
          <CloseButton floating onClick={onLeaveRoom} />
        </div>
        <div className="pointer-events-auto pr-2">
          <CodeChip code={roomCode} floating />
        </div>
      </div>

      <section
        ref={sheet.sheetRef}
        aria-label={`Places for ${food.name}`}
        className="absolute inset-x-0 bottom-0 flex h-[calc(100%-env(safe-area-inset-top)-56px)] flex-col rounded-t-[16px] bg-surface shadow-[0_-2px_16px_rgba(0,0,0,0.12)]"
        style={sheet.sheetStyle}
      >
        <div
          aria-expanded={isFull}
          aria-label={isFull ? "Collapse list" : "Expand list"}
          className="shrink-0 cursor-grab touch-none px-4 pb-3"
          onClick={sheet.toggle}
          role="button"
          tabIndex={0}
          onKeyDown={(event) => {
            if (event.key === "Enter" || event.key === " ") {
              event.preventDefault();
              sheet.toggle();
            }
          }}
          {...sheet.dragHandlers}
        >
          <div className="mx-auto mb-2.5 mt-[6px] h-[5px] w-9 rounded-full bg-label-tertiary" />
          <h1 className="text-[22px] font-bold leading-7">
            {food.name} <span className="font-normal">{food.emoji}</span>
          </h1>
          <p className="text-[13px] leading-[18px] text-label-secondary">{preferenceSummary}</p>
        </div>

        <ul
          className={`min-h-0 flex-1 border-t-[0.5px] border-separator pb-[env(safe-area-inset-bottom)] [&>li+li]:border-t-[0.5px] [&>li+li]:border-separator ${
            isFull ? "overflow-y-auto overscroll-contain" : "touch-none overflow-hidden"
          }`}
          {...(isFull ? undefined : sheet.dragHandlers)}
        >
          {places.map((place, index) => (
            <PlaceRow
              key={placeKey(place)}
              onSelect={() => setSelectedKey(placeKey(place))}
              place={place}
              rank={index + 1}
              selected={selectedPlace !== null && placeKey(place) === placeKey(selectedPlace)}
            />
          ))}
        </ul>
      </section>
    </div>
  );
}
