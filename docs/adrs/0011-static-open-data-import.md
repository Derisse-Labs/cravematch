# 0011. Food and place data imported offline from open sources

- Status: Superseded by 0012
- Date: 2026-12-04

## Context

`lib/foods.ts` is hand-typed and small, and the locations screen invents ratings, review counts and tags. We want real data for free. The app must stay static, with no server of our own and no secrets in the bundle (`agents.md`). Google Places, Yelp and TripAdvisor forbid storing their data, so they cannot feed static data.

## Decision

- A dev-only script, `scripts/import-places.ts`, run by hand, calls free APIs: Overpass (OpenStreetMap places), Geoapify (OSM-based; key kept in local `.env`), the Wikimedia/Wikidata API (dishes and photos) and Unsplash/Pexels (backup photos). Overture Maps Places can fill gaps from its bulk download.
- The script writes `data/places.raw.json`. A person curates it into `data/places.curated.json`, and `lib/foods.ts` is generated from that and committed.
- Photos are downloaded into `public/foods/`, not hotlinked.
- The app never calls these APIs. We credit OpenStreetMap (ODbL) and CC-licensed photos in the UI.
- Made-up ratings and review counts are removed.

## Options considered

- Call a places API live from the app: fresh data and real ratings, but it needs a key proxy (a server of our own), is slower, fails offline, and breaks the static-data rule.
- Google Places with its free credit: its terms forbid caching the results, so it cannot feed static data.
- Keep typing data by hand: does not scale past a few dishes.

## Consequences

- The app stays fast, offline-capable and free of secrets.
- Data is as fresh as the last import run; someone must rerun and curate it.
- No ratings, unless we curate our own.
- We must keep the OSM and photo attribution visible, and keep the credits list in step with the photos.
