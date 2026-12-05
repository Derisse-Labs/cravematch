import { useMemo, useState } from "react";
import type { KeyboardEvent } from "react";

import { MapPinIcon } from "@/components/icons";
import { PlaceRow } from "@/components/place-row";
import { photoCredits } from "@/lib/credits";
import { CloseButton, RoomPlate } from "@/components/top-bar";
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
  const [mapLoaded, setMapLoaded] = useState(false);
  const sheet = useBottomSheet();

  const selectedPlace = useMemo(
    () => places.find((place) => placeKey(place) === selectedKey) ?? places[0] ?? null,
    [places, selectedKey],
  );
  const mapUrl = selectedPlace ? getEmbeddedMapUrl(selectedPlace) : "";
  const isFull = sheet.snap === "full";
  const photoCredit = photoCredits.find((credit) => credit.foodId === food.id);

  return (
    <div ref={sheet.containerRef} className="relative min-h-0 flex-1 overflow-hidden">
      {/* Map fills the area above the half-height sheet, so its pin stays visible. */}
      {/* While the sheet is dragged the map iframe must not take the pointer: a cross-origin frame
          swallows the moves and the release, and the sheet would stay stuck mid-drag. */}
      <div
        className={`absolute inset-x-0 top-0 bg-fill ${sheet.isDragging ? "pointer-events-none" : ""}`}
        style={{ height: sheet.halfTop !== null ? sheet.halfTop + 28 : "calc(50% + 28px)" }}
      >
        <MapPlaceholder />
        {mapUrl ? (
          <iframe
            className={`relative h-full w-full border-0 transition-opacity duration-300 ${mapLoaded ? "opacity-100" : "opacity-0"}`}
            onLoad={() => setMapLoaded(true)}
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
          <RoomPlate code={roomCode} floating srLabel />
        </div>
      </div>

      <section
        ref={sheet.sheetRef}
        aria-label={`Places for ${food.name}`}
        className="absolute inset-x-0 bottom-0 flex max-h-[calc(100%-env(safe-area-inset-top)-56px)] flex-col rounded-t-[16px] bg-surface shadow-[0_-2px_16px_rgba(0,0,0,0.12)]"
        style={sheet.sheetStyle}
      >
        <div
          className={`shrink-0 touch-none px-4 pb-3 ${sheet.canExpand ? "cursor-grab" : ""}`}
          {...(sheet.canExpand
            ? {
                "aria-expanded": isFull,
                "aria-label": isFull ? "Collapse list" : "Expand list",
                onClick: sheet.toggle,
                onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => {
                  if (event.key === "Enter" || event.key === " ") {
                    event.preventDefault();
                    sheet.toggle();
                  }
                },
                role: "button",
                tabIndex: 0,
              }
            : undefined)}
          {...sheet.dragHandlers}
        >
          {/* The grabber only appears when there is more list to reveal. */}
          <div
            className={`mx-auto mb-2.5 mt-[6px] h-[5px] w-9 rounded-full bg-label-tertiary ${
              sheet.canExpand ? "" : "invisible"
            }`}
          />
          <h1 className="text-[22px] font-bold leading-7">
            {food.name} <span className="font-normal">{food.emoji}</span>
          </h1>
          <p className="text-[13px] leading-[18px] text-label-secondary">{preferenceSummary}</p>
        </div>

        <ul
          ref={sheet.listRef}
          className={`min-h-0 border-t-[0.5px] border-separator pb-[env(safe-area-inset-bottom)] [&>li+li]:border-t-[0.5px] [&>li+li]:border-separator ${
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
          <li className="border-t-0! px-4 pb-4 pt-3 text-[13px] leading-[18px] text-label-secondary">
            Places ©{" "}
            <a className="underline" href="https://www.openstreetmap.org/copyright" rel="noreferrer" target="_blank">
              OpenStreetMap contributors
            </a>
            {photoCredit ? (
              <>
                {" · Photo "}
                <a className="underline" href={photoCredit.sourceUrl} rel="noreferrer" target="_blank">
                  {photoCredit.author}
                </a>
                {`, ${photoCredit.license}`}
              </>
            ) : null}
          </li>
        </ul>
      </section>
    </div>
  );
}

/** Street-grid ground shown until the map embed paints (the iframe is white while loading). */
function MapPlaceholder() {
  return (
    <div
      aria-hidden="true"
      className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-label-secondary"
      style={{
        backgroundImage:
          "repeating-linear-gradient(0deg, transparent 0 46px, var(--color-surface) 46px 52px), repeating-linear-gradient(90deg, transparent 0 70px, var(--color-surface) 70px 76px)",
        backgroundPosition: "-20px -10px",
      }}
    >
      <span className="flex h-10 w-10 items-center justify-center rounded-full bg-surface shadow-[0_1px_4px_rgba(0,0,0,0.18)]">
        <MapPinIcon />
      </span>
      <span className="rounded-[6px] bg-surface px-2 py-0.5 text-[13px]">Loading map</span>
    </div>
  );
}
