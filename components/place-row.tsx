import { ChevronRightIcon, StarIcon } from "@/components/icons";
import type { RankedFoodPlace } from "@/lib/types";

type PlaceRowProps = {
  place: RankedFoodPlace;
  rank: number;
  selected: boolean;
  onSelect: () => void;
};

export function PlaceRow({ place, rank, selected, onSelect }: PlaceRowProps) {
  return (
    <li className={`transition-colors ${selected ? "bg-fill/60" : ""}`}>
      <button
        aria-expanded={selected}
        className="flex min-h-[64px] w-full items-center gap-3 px-4 py-2.5 text-left transition-colors active:bg-fill"
        onClick={onSelect}
        type="button"
      >
        <span
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] text-[15px] font-semibold tabular-nums transition-colors ${
            selected ? "bg-accent text-on-accent" : "text-label-secondary"
          }`}
        >
          {rank}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[17px] font-semibold leading-[22px]">{place.name}</span>
          <span className="flex items-center gap-1 truncate text-[15px] leading-5 text-label-secondary">
            {place.distanceLabel} ·
            <StarIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="sr-only">Rating</span>
            {place.rating.toFixed(1)} · {place.price}
          </span>
        </span>
        <ChevronRightIcon
          className={`h-4 w-4 shrink-0 text-label-tertiary transition-transform duration-200 ${selected ? "rotate-90" : ""}`}
        />
      </button>

      {selected ? (
        <div className="pb-4 pl-[52px] pr-4">
          <p className="text-[15px] leading-5">{place.address}</p>
          <p className="mt-1 text-[15px] leading-5 text-label-secondary">
            {place.reviewCount.toLocaleString()} reviews
            {place.tags.length > 0 ? ` · ${place.tags.join(", ")}` : ""}
          </p>
          <a
            className="relative after:absolute after:inset-x-0 after:-inset-y-1 after:content-[''] mt-3 inline-flex h-9 items-center rounded-full bg-fill px-4 text-[15px] font-semibold text-label transition-opacity active:opacity-60 active:duration-0"
            href={place.googleMapsUrl}
            rel="noreferrer"
            target="_blank"
          >
            Open in Maps
          </a>
        </div>
      ) : null}
    </li>
  );
}
