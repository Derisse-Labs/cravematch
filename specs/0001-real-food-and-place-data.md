# 0001. Real food and place data from free open sources

- Status: Implemented
- Date: 2026-12-04
- ADRs: docs/adrs/0011-static-open-data-import.md

## Goal

The app has 5 dishes with 2 hand-typed places each, and the ratings, review counts and tags on the locations screen are made up. Players should swipe a fuller Da Nang menu and see real places, built only from free data we are allowed to store.

## Scope

In scope:
- About 20 to 30 dishes common in Da Nang, each with a stored photo.
- 3 to 5 real places per dish (name, address, coordinates, price, opening hours where known).
- A dev-only import script that calls free APIs and writes a raw file for review.
- Attribution for OpenStreetMap and for photos that need credit.
- Removing the made-up rating and review count.

Out of scope:
- Any API call from the app at build or runtime.
- Real ratings or reviews (no free source lets us store them).
- Cities other than Da Nang.

## Behavior

- Swipe shows the larger dish list, each dish with its local photo. Photos load offline once the PWA has cached them.
- The locations screen lists the curated places for the matched dish. Ranking still uses distance, price and the place prompt. Tags come from the data, not from a hash.
- The rating and review count are no longer shown.
- The locations screen shows "© OpenStreetMap contributors" and a "Photo credits" link that lists each photo's author and license.
- A dish with no curated places is not shipped (the import fails the check instead).

## Data and API

- `FoodPlace` gains optional `tags: string[]`, `openingHours: string` and `source: "osm" | "overture" | "manual"`.
- `RankedFoodPlace` loses `rating` and `reviewCount`.
- `lib/foods.ts` stays the only food data the app reads; it is regenerated from `data/places.curated.json`.
- New `lib/credits.ts`: photo id, author, license, source URL.
- New `scripts/import-places.ts` (run by hand with `pnpm import:places`): calls the Overpass API, Geoapify (key in local `.env` as `GEOAPIFY_KEY`, never `VITE_`), the Wikimedia/Wikidata API and the Unsplash/Pexels API, and writes `data/places.raw.json`.
- Photos stored in `public/foods/<dish-id>.webp`, about 800 px wide.
- No database change.

## Acceptance criteria

- [ ] At least 20 dishes, each with 3 or more places and a local photo.
- [ ] Every place's map pin lands on the place (spot-check 10).
- [ ] No rating or review count appears anywhere.
- [ ] The OSM line and the photo credits are visible on the locations screen.
- [ ] No API key or API call is in the built bundle (`grep` `dist/`).
- [ ] `pnpm build` passes.

## Open questions

- Show opening hours on the place card, or keep it for later?
- Who curates prices: the import (blank) and a manual pass, or skip price for places without one?
