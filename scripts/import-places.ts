// Dev-only import of real Da Nang food places and dish photos (spec 0001, ADR 0011).
//
// Run by hand: `pnpm import:places` (or `node scripts/import-places.ts`).
// Node built-ins only. Every API response is cached under data/cache/, so a rerun
// works offline and does not hit the APIs again. Delete a cache file to refresh it.
//
// Sources (all free, all storable):
// - Overpass API (OpenStreetMap, ODbL): restaurants, fast food, cafes, food courts.
// - Geoapify Places (OSM-based), only when GEOAPIFY_KEY is set in the environment.
// - Nominatim reverse geocoding (OSM), for places without an address in their tags.
// - Wikimedia Commons API, for one photo per dish.
// Never Google Places, Yelp or TripAdvisor, and no scraping.
//
// Outputs:
// - data/places.raw.json      every candidate per dish, for review
// - data/places.curated.json  3 to 5 places per dish, picked by the rule in selectPlaces()
// - public/foods/<id>.webp    about 800 px wide
// The app reads the deck from Supabase (spec 0007, ADR 0012), not from these files.
//
// Flags:
// - --counts        stop after matching and print the candidates per dish.
// - --from-curated  skip selection and use a hand-edited data/places.curated.json.
// - --push          send the curated deck to Supabase through cravematch.import_deck(),
//                   signed in as an admin. Rows edited by hand are left alone; nothing
//                   is deleted. Needs VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY,
//                   CRAVEMATCH_ADMIN_EMAIL and CRAVEMATCH_ADMIN_PASSWORD (local .env
//                   files; the admin values never get a VITE_ prefix).
// - --emit-seed     write the deck as a migration, db/migrations/<SEED_VERSION>_seed_deck.sql.
//                   Used once to seed the database; kept so the seed can be reproduced.

import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

const ROOT = join(import.meta.dirname, "..");
const CACHE = join(ROOT, "data", "cache");
const PHOTO_CACHE = join(CACHE, "photos");
const COMMONS_CACHE = join(CACHE, "commons");
const OVERPASS_CACHE = join(CACHE, "overpass.json");
const GEOAPIFY_CACHE = join(CACHE, "geoapify.json");
const NOMINATIM_CACHE = join(CACHE, "nominatim.json");
const RAW_OUT = join(ROOT, "data", "places.raw.json");
const CURATED_OUT = join(ROOT, "data", "places.curated.json");
const SEED_VERSION = "20261205000100";
const SEED_OUT = join(ROOT, "db", "migrations", `${SEED_VERSION}_seed_deck.sql`);
const PUBLIC_FOODS = join(ROOT, "public", "foods");

const USER_AGENT = "cravematch-data-import/0.1";
// south, west, north, east
const BBOX = { south: 15.95, west: 108.1, north: 16.15, east: 108.3 };
const CITY_CENTER = { lat: 16.0674, lng: 108.2208 };
const MIN_PLACES = 3;
const MAX_PLACES = 5;
const MIN_DISHES = 20; // spec 0001 acceptance criterion

const OVERPASS_ENDPOINTS = [
  "https://overpass-api.de/api/interpreter",
  "https://z.overpass-api.de/api/interpreter",
  "https://lz4.overpass-api.de/api/interpreter",
  "https://overpass.private.coffee/api/interpreter",
  "https://maps.mail.ru/osm/tools/overpass/api/interpreter",
];

// ---------------------------------------------------------------------------
// Dishes
// ---------------------------------------------------------------------------

type Dish = {
  id: string;
  name: string;
  emoji: string;
  // Typical price per person in Da Nang, in thousands of VND.
  price: string;
  // Tested on the lowercased name with its diacritics. Use for Vietnamese words,
  // so "phở" (noodle soup) does not match "phố" (street).
  vi: RegExp[];
  // Tested on the diacritic-free name, only when the name has no Vietnamese diacritics.
  ascii?: RegExp[];
  // Tested on the diacritic-free name, always (English words).
  en?: RegExp[];
  // Tested on the diacritic-free name; a hit cancels an ASCII match (e.g. "Cafe Pho Xua", old street).
  asciiExclude?: RegExp[];
  // OSM cuisine values that place a restaurant in this dish. Only the first (main)
  // cuisine value counts, so an Indian restaurant that lists seafood last does not match.
  cuisine?: string[];
  // Commons file page for the photo ("File:...").
  photo: string;
};

// Word boundary that understands Vietnamese letters.
const w = (word: string) => new RegExp(`(^|[^\\p{L}])${word}($|[^\\p{L}])`, "u");

const DISHES: Dish[] = [
  { id: "pho_bo", name: "Phở Bò", emoji: "🍲", price: "40k - 70k", vi: [w("phở")], ascii: [/\bpho\b/], asciiExclude: [/\b(cafe|caphe|ca phe|coffee|banh mi)\b/, /\bpho (xua|bien|co)\b/], photo: "File:Pho Vietnamese noodle soup in Ho Chi Minh City, Vietnam.jpg" },
  { id: "mi_quang", name: "Mì Quảng", emoji: "🍜", price: "30k - 60k", vi: [/mì quảng/, /mỳ quảng/], ascii: [/\bmi quang\b/, /\bmy quang\b/], en: [/\bmy quang\b/, /\bmi quang\b/], photo: "File:Mi Quang 1A Danang.jpg" },
  { id: "bun_bo_hue", name: "Bún Bò Huế", emoji: "🍜", price: "40k - 70k", vi: [/bún bò/], ascii: [/\bbun bo\b/], photo: "File:Bún bò Huế ở Đà Nẵng.jpg" },
  { id: "banh_xeo", name: "Bánh Xèo", emoji: "🥞", price: "20k - 50k", vi: [/bánh xèo/], ascii: [/\bbanh xeo\b/], photo: "File:Bánh xèo 1.jpg" },
  { id: "hai_san", name: "Hải Sản", emoji: "🦐", price: "100k - 300k", vi: [/hải sản/], ascii: [/\bhai san\b/], en: [/\bseafoods?\b/], cuisine: ["seafood", "fish"], photo: "File:Món ăn Cửa Việt, Tết 2022 (nghêu hấp sả, dĩa nghêu) (1a).jpg" },
  { id: "banh_mi", name: "Bánh Mì", emoji: "🥖", price: "15k - 35k", vi: [/bánh mì/, /bánh mỳ/, /bánh my\b/], ascii: [/\bbanh mi\b/, /\bbanh my\b/], en: [/\bbanh mi\b/], photo: "File:Special Baguette (Bánh mì) - Banh Mi Ancient Saigon 2024-12-20.jpg" },
  { id: "com_ga", name: "Cơm Gà", emoji: "🍗", price: "35k - 60k", vi: [/cơm gà/], ascii: [/\bcom ga\b/], en: [/\bchicken rice\b/], photo: "File:Com ga Viet Nam voi ga luoc com vang va nuoc cham.jpg" },
  { id: "bun_cha_ca", name: "Bún Chả Cá", emoji: "🐟", price: "25k - 50k", vi: [/chả cá/, /bún cá/], ascii: [/\bcha ca\b/, /\bbun ca\b/], photo: "File:Bun cha ca.jpg" },
  { id: "banh_canh", name: "Bánh Canh", emoji: "🍜", price: "25k - 45k", vi: [/bánh canh/], ascii: [/\bbanh canh\b/], photo: "File:Banh-Canh-Noodle-Soup.jpg" },
  { id: "bun_mam", name: "Bún Mắm", emoji: "🥢", price: "25k - 45k", vi: [/bún mắm/], ascii: [/\bbun mam\b/], photo: "File:Bún mắm thịt heo luộc ở Đà Nẵng.jpg" },
  { id: "banh_trang_cuon", name: "Bánh Tráng Cuốn Thịt Heo", emoji: "🌯", price: "80k - 150k", vi: [/bánh tráng cuốn/, /cuốn thịt heo/, /bánh tráng thịt heo/], ascii: [/\bbanh trang cuon\b/, /\bbanh trang thit heo\b/], photo: "File:Bánh tráng cuốn thịt heo.jpg" },
  { id: "com_tam", name: "Cơm Tấm", emoji: "🍚", price: "30k - 60k", vi: [/cơm tấm/], ascii: [/\bcom tam\b/], en: [/\bbroken rice\b/], photo: "File:Cơm Tấm, Da Nang, Vietnam.jpg" },
  { id: "bun_cha", name: "Bún Chả", emoji: "🥢", price: "35k - 60k", vi: [/bún chả(?! cá)/], ascii: [/\bbun cha\b(?! ca)/], photo: "File:Bun cha Hanoi.jpg" },
  { id: "lau", name: "Lẩu", emoji: "🫕", price: "150k - 400k", vi: [w("lẩu")], ascii: [/\blau\b/], en: [/\bhot ?pot\b/], cuisine: ["hotpot", "hot_pot"], photo: "File:Lẩu cù lao.jpg" },
  { id: "oc", name: "Ốc", emoji: "🐚", price: "80k - 200k", vi: [w("ốc")], en: [/\bsnails?\b/], photo: "File:Ốc hương rang me.jpg" },
  { id: "che", name: "Chè", emoji: "🍧", price: "15k - 30k", vi: [w("chè")], en: [/\bsweet soup\b/], photo: "File:Chè bà ba.jpg" },
  { id: "bo_ne", name: "Bò Né", emoji: "🥩", price: "40k - 70k", vi: [/bò né/], ascii: [/\bbo ne\b/], photo: "File:Bò né (bò Gia Lai) ng8th2n2021 (2).jpg" },
  { id: "banh_cuon", name: "Bánh Cuốn", emoji: "🥟", price: "25k - 45k", vi: [/bánh cuốn/], ascii: [/\bbanh cuon\b/], photo: "" },
  { id: "hu_tieu", name: "Hủ Tiếu", emoji: "🍜", price: "30k - 50k", vi: [/hủ tiếu/, /hủ tíu/], ascii: [/\bhu tieu\b/, /\bhu tiu\b/], photo: "File:Hủ tiếu.jpg" },
  { id: "chao", name: "Cháo", emoji: "🥣", price: "20k - 40k", vi: [w("cháo")], en: [/\bcongee\b/, /\bporridge\b/], photo: "File:Cháo, Da Nang, Vietnam.jpg" },
  { id: "bun_rieu", name: "Bún Riêu", emoji: "🦀", price: "30k - 50k", vi: [/bún riêu/], ascii: [/\bbun rieu\b/], photo: "" },
  { id: "goi_cuon", name: "Gỏi Cuốn", emoji: "🥗", price: "30k - 60k", vi: [/gỏi cuốn/], ascii: [/\bgoi cuon\b/], photo: "" },
  { id: "mon_chay", name: "Món Chay", emoji: "🥬", price: "25k - 50k", vi: [w("chay")], ascii: [/\bchay\b/], photo: "File:Mì Quảng chay, tháng 9 năm 2018 (1).jpg" },
  { id: "banh_beo", name: "Bánh Bèo", emoji: "🍘", price: "20k - 40k", vi: [/bánh bèo/], ascii: [/\bbanh beo\b/], photo: "File:Bánh Bèo, Da Nang, Vietnam.jpg" },
  { id: "nem_lui", name: "Nem Lụi", emoji: "🍢", price: "40k - 80k", vi: [/nem lụi/, /nem nướng/], ascii: [/\bnem lui\b/, /\bnem nuong\b/], photo: "File:AE liên hoan, Nem lụi ở Bình Tân, ng8th2n2020 (1).jpg" },
  { id: "bun_thit_nuong", name: "Bún Thịt Nướng", emoji: "🥢", price: "30k - 50k", vi: [/bún thịt nướng/], ascii: [/\bbun thit nuong\b/], photo: "File:Bun thit nuong.jpg" },
  { id: "xoi", name: "Xôi", emoji: "🍙", price: "15k - 30k", vi: [w("xôi")], ascii: [/\bxoi\b/], en: [/\bsticky rice\b/], photo: "File:Xôi gà.jpg" },
  { id: "bo_kho", name: "Bò Kho", emoji: "🍛", price: "40k - 60k", vi: [/bò kho/], ascii: [/\bbo kho\b/], photo: "" },
  { id: "banh_khot", name: "Bánh Khọt", emoji: "🥞", price: "30k - 60k", vi: [/bánh khọt/], ascii: [/\bbanh khot\b/], photo: "" },
  { id: "bun_dau", name: "Bún Đậu Mắm Tôm", emoji: "🍢", price: "40k - 70k", vi: [/bún đậu/], ascii: [/\bbun dau\b/], photo: "File:Bún đậu mắm tôm.jpg" },
  { id: "cao_lau", name: "Cao Lầu", emoji: "🍜", price: "30k - 50k", vi: [/cao lầu/], ascii: [/\bcao lau\b/], photo: "" },
  { id: "com_chien", name: "Cơm Chiên", emoji: "🍳", price: "40k - 70k", vi: [/cơm chiên/], ascii: [/\bcom chien\b/], en: [/\bfried rice\b/], photo: "" },
  { id: "banh_trang_nuong", name: "Bánh Tráng Nướng", emoji: "🍕", price: "15k - 30k", vi: [/bánh tráng nướng/], ascii: [/\bbanh trang nuong\b/], photo: "" },
];

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

type OsmTags = Record<string, string>;

type Candidate = {
  name: string;
  lat: number;
  lng: number;
  address: string;
  addressSource: "osm-tags" | "nominatim";
  fullStreetAddress: boolean;
  openingHours?: string;
  osmId: string;
  source: "osm" | "overture";
  matchedBy: string[];
  tags: string[];
  distanceMeters: number;
  osmTags: OsmTags;
};

type Element = { type: string; id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: OsmTags };

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

function readJson<T>(path: string): T | undefined {
  return existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as T) : undefined;
}

function writeJson(path: string, value: unknown) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, JSON.stringify(value, null, 2) + "\n");
}

function asciiFold(value: string) {
  return value
    .toLowerCase()
    .replace(/đ/g, "d")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

// True when the name carries Vietnamese diacritics, so ASCII patterns would be ambiguous.
function hasDiacritics(value: string) {
  return asciiFold(value) !== value.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function distanceMeters(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad;
  const dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return Math.round(2 * 6371000 * Math.asin(Math.sqrt(h)));
}

function inBbox(lat: number, lng: number) {
  return lat >= BBOX.south && lat <= BBOX.north && lng >= BBOX.west && lng <= BBOX.east;
}

function priceAverage(price: string) {
  const values = [...price.matchAll(/(\d+)k/g)].map((match) => Number(match[1]));
  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

// Same thresholds as getPriceTier() in lib/place-ranking.ts.
function priceTier(price: string) {
  const average = priceAverage(price);
  return average <= 30 ? 1 : average <= 80 ? 2 : 3;
}

async function fetchWithRetry(url: string, init: RequestInit, label: string, attempts = 3): Promise<Response | undefined> {
  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    try {
      const response = await fetch(url, { ...init, headers: { "User-Agent": USER_AGENT, ...(init.headers ?? {}) }, signal: AbortSignal.timeout(180_000) });
      if (response.ok) {
        return response;
      }
      console.warn(`  ${label}: HTTP ${response.status} (attempt ${attempt}/${attempts})`);
      // Rate limited: honour Retry-After (seconds), or wait 30 s.
      if (response.status === 429 && attempt < attempts) {
        await sleep((Number(response.headers.get("retry-after")) || 30) * 1000);
        continue;
      }
    } catch (error) {
      console.warn(`  ${label}: ${(error as Error).message} (attempt ${attempt}/${attempts})`);
    }
    if (attempt < attempts) {
      await sleep(5_000 * 2 ** (attempt - 1));
    }
  }
  return undefined;
}

// ---------------------------------------------------------------------------
// Sources
// ---------------------------------------------------------------------------

async function loadOverpass(): Promise<Element[]> {
  const cached = readJson<{ elements: Element[] }>(OVERPASS_CACHE);
  if (cached) {
    console.log(`Overpass: ${cached.elements.length} elements from cache`);
    return cached.elements;
  }

  const { south, west, north, east } = BBOX;
  const query = `[out:json][timeout:180];(nwr["amenity"~"^(restaurant|fast_food|cafe|food_court)$"](${south},${west},${north},${east}););out center tags;`;
  for (let round = 1; round <= 4; round += 1) {
    for (const endpoint of OVERPASS_ENDPOINTS) {
      const response = await fetchWithRetry(endpoint, { method: "POST", body: new URLSearchParams({ data: query }) }, `Overpass ${endpoint}`, 1);
      if (!response) continue;
      const text = await response.text();
      // Some mirrors answer 200 with an HTML error page.
      if (!text.trimStart().startsWith("{")) {
        console.warn(`  Overpass ${endpoint}: not JSON`);
        continue;
      }
      const data = JSON.parse(text) as { elements: Element[] };
      writeJson(OVERPASS_CACHE, data);
      console.log(`Overpass: ${data.elements.length} elements from ${endpoint}`);
      return data.elements;
    }
    console.warn(`Overpass: every endpoint failed, retrying (round ${round})`);
    await sleep(15_000 * round);
  }
  throw new Error("Overpass: no endpoint answered. Try again later.");
}

// Geoapify serves OSM data; its raw OSM tags are merged in like Overpass elements.
async function loadGeoapify(): Promise<Element[]> {
  const cached = readJson<Element[]>(GEOAPIFY_CACHE);
  if (cached) {
    console.log(`Geoapify: ${cached.length} places from cache`);
    return cached;
  }
  const key = process.env.GEOAPIFY_KEY;
  if (!key) {
    console.log("Geoapify: GEOAPIFY_KEY not set, skipped");
    return [];
  }

  const elements: Element[] = [];
  const { south, west, north, east } = BBOX;
  for (let offset = 0; offset < 5000; offset += 500) {
    const url =
      "https://api.geoapify.com/v2/places?categories=catering.restaurant,catering.fast_food,catering.cafe,catering.food_court" +
      `&filter=rect:${west},${south},${east},${north}&limit=500&offset=${offset}&apiKey=${encodeURIComponent(key)}`;
    const response = await fetchWithRetry(url, {}, "Geoapify");
    if (!response) break;
    const data = (await response.json()) as { features: { properties: { lat: number; lon: number; datasource?: { raw?: OsmTags & { osm_id?: number; osm_type?: string } } } }[] };
    for (const feature of data.features) {
      const raw = feature.properties.datasource?.raw;
      if (!raw?.osm_id || !raw.name) continue;
      const { osm_id, osm_type, ...tags } = raw;
      const type = osm_type === "w" ? "way" : osm_type === "r" ? "relation" : "node";
      elements.push({ type, id: Math.abs(Number(osm_id)), lat: feature.properties.lat, lon: feature.properties.lon, tags: Object.fromEntries(Object.entries(tags).map(([k, v]) => [k, String(v)])) });
    }
    if (data.features.length < 500) break;
  }
  writeJson(GEOAPIFY_CACHE, elements);
  console.log(`Geoapify: ${elements.length} places`);
  return elements;
}

type NominatimResult = { address?: Record<string, string>; display_name?: string };

const nominatimCache: Record<string, NominatimResult> = readJson(NOMINATIM_CACHE) ?? {};
let lastNominatimCall = 0;

async function reverseGeocode(lat: number, lng: number): Promise<NominatimResult | undefined> {
  const key = `${lat.toFixed(6)},${lng.toFixed(6)}`;
  if (nominatimCache[key]) return nominatimCache[key];

  // Nominatim usage policy: at most 1 request per second.
  const wait = lastNominatimCall + 1100 - Date.now();
  if (wait > 0) await sleep(wait);
  lastNominatimCall = Date.now();

  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1&accept-language=vi`;
  const response = await fetchWithRetry(url, {}, "Nominatim");
  if (!response) return undefined;
  const result = (await response.json()) as NominatimResult;
  nominatimCache[key] = result;
  writeJson(NOMINATIM_CACHE, nominatimCache);
  return result;
}

// ---------------------------------------------------------------------------
// Addresses, matching, tags
// ---------------------------------------------------------------------------

function cityPart(district?: string, city?: string) {
  const parts = [district, city && !/đà nẵng|da nang/i.test(city) ? city : undefined, "Đà Nẵng"];
  return parts.filter(Boolean).join(", ");
}

function addressFromTags(tags: OsmTags) {
  const street = tags["addr:street"];
  if (!street) return undefined;
  const number = tags["addr:housenumber"];
  const district = tags["addr:district"] ?? tags["addr:subdistrict"] ?? tags["addr:suburb"];
  return { address: `${number ? `${number} ` : ""}${street}, ${cityPart(district, tags["addr:city"])}`, full: Boolean(number) };
}

function addressFromNominatim(result: NominatimResult) {
  const a = result.address;
  if (!a) return undefined;
  const road = a.road ?? a.pedestrian ?? a.footway;
  // Prefer the ward ("Phường ..."); "Tổ dân phố" (residential group) is too fine-grained.
  const area = [a.city_district, a.suburb, a.quarter].find((value) => value && /^(Phường|Xã|Quận)/.test(value)) ?? a.city_district ?? a.suburb;
  const head = road ? `${a.house_number ? `${a.house_number} ` : ""}${road}` : undefined;
  const parts = [head, area].filter(Boolean);
  if (parts.length === 0) return undefined;
  return { address: `${parts.join(", ")}, Đà Nẵng`, full: Boolean(a.house_number && road) };
}

function placeNames(tags: OsmTags) {
  return [tags.name, tags["name:vi"], tags["name:en"], tags.alt_name, tags.official_name, tags.brand].filter((name): name is string => Boolean(name));
}

function cuisines(tags: OsmTags) {
  return (tags.cuisine ?? "").split(";").map((value) => value.trim().toLowerCase()).filter(Boolean);
}

// Returns why the place matches the dish, or an empty list.
function matchDish(dish: Dish, tags: OsmTags) {
  const reasons: string[] = [];
  for (const name of placeNames(tags)) {
    const lower = name.toLowerCase().normalize("NFC");
    const folded = asciiFold(name);
    if (dish.vi.some((re) => re.test(lower))) reasons.push(`name:${name}`);
    else if (!hasDiacritics(name) && dish.ascii?.some((re) => re.test(folded)) && !dish.asciiExclude?.some((re) => re.test(folded))) reasons.push(`name:${name}`);
    else if (dish.en?.some((re) => re.test(folded))) reasons.push(`name:${name}`);
  }
  const mainCuisine = cuisines(tags)[0];
  if (mainCuisine && dish.cuisine?.includes(mainCuisine)) reasons.push(`cuisine:${mainCuisine}`);
  return [...new Set(reasons)];
}


// Tag rules. Tags come only from the data below; nothing is guessed.
// - quick:  amenity=fast_food, or takeaway=yes|only.
// - local:  cuisine includes vietnamese, noodle(s) or regional, or the name contains a
//           Vietnamese dish word (any dish pattern above).
// - casual: amenity=fast_food|food_court, or the dish's price tier is 1 or 2
//           (average of its price range at most 80k, as in lib/place-ranking.ts).
// - lively: outdoor_seating=yes, or a seafood restaurant (cuisine seafood/fish, or the
//           place matched the hai_san dish by name).
// - cozy:   only when description or name says cozy/cosy/"ấm cúng".
// - date:   only when cuisine includes fine_dining, or description/name says romantic/"lãng mạn".
function deriveTags(dish: Dish, tags: OsmTags, matchedByName: boolean) {
  const amenity = tags.amenity;
  const cuisineValues = cuisines(tags);
  const names = placeNames(tags).map((name) => name.toLowerCase().normalize("NFC"));
  const text = [...names, (tags.description ?? "").toLowerCase()].join(" | ");
  const result: string[] = [];

  if (amenity === "fast_food" || tags.takeaway === "yes" || tags.takeaway === "only") result.push("quick");
  const namesADish = DISHES.some((other) => matchDish(other, tags).some((reason) => reason.startsWith("name:")));
  if (cuisineValues.some((value) => ["vietnamese", "noodle", "noodles", "regional"].includes(value)) || namesADish) {
    result.push("local");
  }
  if (amenity === "fast_food" || amenity === "food_court" || priceTier(dish.price) <= 2) result.push("casual");
  if (tags.outdoor_seating === "yes" || cuisineValues.includes("seafood") || cuisineValues.includes("fish") || (dish.id === "hai_san" && matchedByName)) {
    result.push("lively");
  }
  if (/\bcozy\b|\bcosy\b|ấm cúng/.test(text)) result.push("cozy");
  if (cuisineValues.includes("fine_dining") || /\bromantic\b|lãng mạn/.test(text)) result.push("date");
  return result;
}

// ---------------------------------------------------------------------------
// Selection
// ---------------------------------------------------------------------------

// Deterministic rule: places with a full street address (house number and street) first,
// taken from OSM tags before Nominatim, then closest to the city center, then OSM id.
// One place per name (chain branches) unless that leaves fewer than MIN_PLACES.
function selectPlaces(candidates: Candidate[]) {
  const rank = (candidate: Candidate) => (candidate.fullStreetAddress ? (candidate.addressSource === "osm-tags" ? 0 : 1) : 2);
  const sorted = [...candidates].sort((a, b) => rank(a) - rank(b) || a.distanceMeters - b.distanceMeters || a.osmId.localeCompare(b.osmId));
  const picked: Candidate[] = [];
  const names = new Set<string>();
  for (const candidate of sorted) {
    if (picked.length < MAX_PLACES && !names.has(asciiFold(candidate.name))) {
      picked.push(candidate);
      names.add(asciiFold(candidate.name));
    }
  }
  for (const candidate of sorted) {
    if (picked.length < MIN_PLACES && !picked.includes(candidate)) picked.push(candidate);
  }
  return picked;
}

function dedupe(candidates: Candidate[]) {
  const kept: Candidate[] = [];
  for (const candidate of candidates) {
    // Same place mapped twice: same name within 300 m, or one name extends the other
    // ("Bún Mắm Vân" / "Bun Mam Van 20k") within 50 m.
    const key = asciiFold(candidate.name);
    const twin = kept.find((other) => {
      const otherKey = asciiFold(other.name);
      const meters = distanceMeters(other, candidate);
      return (otherKey === key && meters < 300) || ((otherKey.startsWith(key) || key.startsWith(otherKey)) && meters < 50);
    });
    if (!twin) {
      kept.push(candidate);
    } else if (Object.keys(candidate.osmTags).length > Object.keys(twin.osmTags).length) {
      kept[kept.indexOf(twin)] = candidate;
    }
  }
  return kept;
}

// ---------------------------------------------------------------------------
// Photos
// ---------------------------------------------------------------------------

type PhotoCredit = { foodId: string; author: string; license: string; sourceUrl: string };

function stripHtml(value: string) {
  return value
    .replace(/<[^>]*>/g, "")
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#0?39;/g, "'")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .replace(/\s*\((talk|thảo luận)\)$/i, "")
    .trim();
}

async function loadPhoto(dish: Dish): Promise<PhotoCredit | undefined> {
  if (!dish.photo) {
    console.warn(`  ${dish.id}: no photo chosen`);
    return undefined;
  }
  const metaPath = join(COMMONS_CACHE, `${dish.id}.json`);
  type ImageInfo = { thumburl: string; descriptionurl: string; extmetadata: Record<string, { value: string }> };
  let meta = readJson<{ title: string; info: ImageInfo }>(metaPath);

  if (!meta || meta.title !== dish.photo) {
    const url =
      "https://commons.wikimedia.org/w/api.php?action=query&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=800&format=json&titles=" +
      encodeURIComponent(dish.photo);
    const response = await fetchWithRetry(url, {}, `Commons ${dish.photo}`, 5);
    if (!response) return undefined;
    const data = (await response.json()) as { query: { pages: Record<string, { imageinfo?: ImageInfo[] }> } };
    const info = Object.values(data.query.pages)[0]?.imageinfo?.[0];
    if (!info) {
      console.warn(`  ${dish.id}: ${dish.photo} not found on Commons`);
      return undefined;
    }
    meta = { title: dish.photo, info };
    writeJson(metaPath, meta);
    await sleep(2000);
  }

  const extension = (meta.info.thumburl.match(/\.(jpe?g|png|webp)$/i)?.[1] ?? "jpg").toLowerCase();
  const download = join(PHOTO_CACHE, `${dish.id}.${extension}`);
  const marker = join(PHOTO_CACHE, `${dish.id}.source.txt`);
  const output = join(PUBLIC_FOODS, `${dish.id}.webp`);
  const fresh = existsSync(download) && existsSync(marker) && readFileSync(marker, "utf8") === dish.photo;
  if (!fresh) {
    const response = await fetchWithRetry(meta.info.thumburl, {}, `Commons download ${dish.id}`, 5);
    if (!response) return undefined;
    mkdirSync(PHOTO_CACHE, { recursive: true });
    writeFileSync(download, Buffer.from(await response.arrayBuffer()));
    writeFileSync(marker, dish.photo);
    await sleep(2000);
  }
  if (!fresh || !existsSync(output)) {
    mkdirSync(PUBLIC_FOODS, { recursive: true });
    execFileSync("cwebp", ["-quiet", "-q", "75", "-resize", "800", "0", download, "-o", output]);
  }

  const ext = meta.info.extmetadata;
  return {
    foodId: dish.id,
    author: stripHtml(ext.Artist?.value ?? "Unknown") || "Unknown",
    license: stripHtml(ext.LicenseShortName?.value ?? "See source"),
    sourceUrl: meta.info.descriptionurl,
  };
}

// ---------------------------------------------------------------------------
// Output
// ---------------------------------------------------------------------------

type CuratedPlace = {
  name: string;
  address: string;
  lat: number;
  lng: number;
  price: string;
  tags: string[];
  openingHours?: string;
  source: "osm" | "overture" | "manual";
  osmId?: string;
};
type CuratedDish = { id: string; name: string; emoji: string; places: CuratedPlace[] };

// The payload of cravematch.import_deck(): one entry per dish, in swipe order.
function deckPayload(curated: CuratedDish[], credits: PhotoCredit[]) {
  return curated.map((dish, index) => {
    const credit = credits.find((entry) => entry.foodId === dish.id);
    const definition = DISHES.find((item) => item.id === dish.id);
    return {
      id: dish.id,
      name: dish.name,
      emoji: dish.emoji,
      photoUrl: `/foods/${dish.id}.webp`,
      photoCredit: credit ? { author: credit.author, license: credit.license, sourceUrl: credit.sourceUrl } : null,
      priceRange: definition?.price ?? dish.places[0]?.price ?? "",
      sortOrder: (index + 1) * 10,
      places: dish.places.map((place) => ({
        osmId: place.osmId,
        name: place.name,
        address: place.address,
        lat: place.lat,
        lng: place.lng,
        openingHours: place.openingHours ?? null,
        tags: place.tags,
        source: place.source,
      })),
    };
  });
}

function writeSeed(payload: ReturnType<typeof deckPayload>) {
  const json = JSON.stringify(payload, null, 2);
  if (json.includes("$deck$")) throw new Error("The deck contains the SQL quote tag $deck$.");
  const body =
    "-- migrate:up\n\n" +
    "-- Seed of the food deck (spec 0007), generated by `pnpm import:places -- --from-curated --emit-seed`\n" +
    "-- from data/places.curated.json. Place data © OpenStreetMap contributors (ODbL); photo credits\n" +
    "-- from Wikimedia Commons. Runs as the schema owner, so import_deck() bypasses the admin RLS check.\n\n" +
    `select cravematch.import_deck($deck$${json}$deck$::jsonb);\n\n` +
    "-- migrate:down\n\n" +
    "delete from cravematch.dish_places;\n" +
    "delete from cravematch.places;\n" +
    "delete from cravematch.dishes;\n";
  writeFileSync(SEED_OUT, body);
  console.log(`Wrote ${SEED_OUT}`);
}

async function pushDeck(payload: ReturnType<typeof deckPayload>) {
  const url = process.env.VITE_SUPABASE_URL;
  const anonKey = process.env.VITE_SUPABASE_ANON_KEY;
  const email = process.env.CRAVEMATCH_ADMIN_EMAIL;
  const password = process.env.CRAVEMATCH_ADMIN_PASSWORD;
  if (!url || !anonKey || !email || !password) {
    throw new Error("--push needs VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, CRAVEMATCH_ADMIN_EMAIL and CRAVEMATCH_ADMIN_PASSWORD.");
  }

  const signIn = await fetch(`${url}/auth/v1/token?grant_type=password`, {
    method: "POST",
    headers: { apikey: anonKey, "Content-Type": "application/json" },
    body: JSON.stringify({ email, password }),
  });
  if (!signIn.ok) throw new Error(`Admin sign-in failed: ${signIn.status} ${await signIn.text()}`);
  const { access_token: token } = (await signIn.json()) as { access_token: string };

  const response = await fetch(`${url}/rest/v1/rpc/import_deck`, {
    method: "POST",
    headers: {
      apikey: anonKey,
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
      "Content-Profile": "cravematch",
    },
    body: JSON.stringify({ p_deck: payload }),
  });
  if (!response.ok) throw new Error(`import_deck failed: ${response.status} ${await response.text()}`);
  console.log(`Pushed ${payload.length} dishes and ${await response.text()} dish-place links to ${url}`);
}

function check(curated: CuratedDish[], credits: PhotoCredit[]) {
  const problems: string[] = [];
  if (curated.length < MIN_DISHES) problems.push(`only ${curated.length} dishes, spec 0001 wants at least ${MIN_DISHES}`);
  for (const dish of curated) {
    if (dish.places.length < MIN_PLACES) problems.push(`${dish.id}: only ${dish.places.length} places`);
    for (const place of dish.places) {
      if (!inBbox(place.lat, place.lng)) problems.push(`${dish.id}: ${place.name} is outside the bbox`);
      if (!place.address.trim()) problems.push(`${dish.id}: ${place.name} has no address`);
    }
    const photo = join(PUBLIC_FOODS, `${dish.id}.webp`);
    if (!existsSync(photo) || readFileSync(photo).length === 0) problems.push(`${dish.id}: missing ${photo}`);
    if (!credits.some((credit) => credit.foodId === dish.id)) problems.push(`${dish.id}: no photo credit`);
  }
  return problems;
}

// ---------------------------------------------------------------------------
// Main
// ---------------------------------------------------------------------------

async function buildCandidates() {
  const elements = [...(await loadOverpass()), ...(await loadGeoapify())];
  const seen = new Set<string>();
  const raw: Record<string, Candidate[]> = {};

  for (const dish of DISHES) raw[dish.id] = [];

  for (const element of elements) {
    const tags = element.tags ?? {};
    const osmId = `${element.type}/${element.id}`;
    const lat = element.lat ?? element.center?.lat;
    const lng = element.lon ?? element.center?.lon;
    const name = tags.name ?? tags["name:vi"] ?? tags["name:en"];
    if (seen.has(osmId) || !name || lat === undefined || lng === undefined || !inBbox(lat, lng)) continue;
    seen.add(osmId);

    for (const dish of DISHES) {
      const matchedBy = matchDish(dish, tags);
      if (matchedBy.length === 0) continue;
      raw[dish.id].push({
        name,
        lat: Number(lat.toFixed(6)),
        lng: Number(lng.toFixed(6)),
        address: "",
        addressSource: "osm-tags",
        fullStreetAddress: false,
        openingHours: tags.opening_hours,
        osmId,
        source: "osm",
        matchedBy,
        tags: deriveTags(dish, tags, matchedBy.some((reason) => reason.startsWith("name:"))),
        distanceMeters: distanceMeters({ lat, lng }, CITY_CENTER),
        osmTags: tags,
      });
    }
  }

  if (process.argv.includes("--counts")) {
    for (const dish of DISHES) {
      const list = dedupe(raw[dish.id]);
      console.log(`${dish.id}: ${list.length} (${list.filter((c) => c.osmTags["addr:street"]).length} with street)  ${list.map((c) => c.name).join(" | ")}`);
    }
    process.exit(0);
  }

  // Addresses: OSM tags first, Nominatim reverse geocoding otherwise.
  let lookups = 0;
  for (const dish of DISHES) {
    raw[dish.id] = dedupe(raw[dish.id]);
    for (const candidate of raw[dish.id]) {
      const fromTags = addressFromTags(candidate.osmTags);
      if (fromTags) {
        candidate.address = fromTags.address;
        candidate.fullStreetAddress = fromTags.full;
        continue;
      }
      lookups += 1;
      const result = await reverseGeocode(candidate.lat, candidate.lng);
      const fromNominatim = result && addressFromNominatim(result);
      if (fromNominatim) {
        candidate.address = fromNominatim.address;
        candidate.addressSource = "nominatim";
        candidate.fullStreetAddress = fromNominatim.full;
      }
    }
    raw[dish.id] = raw[dish.id].filter((candidate) => candidate.address);
  }
  console.log(`Addresses: ${lookups} candidates needed Nominatim (cached after the first run)`);
  return raw;
}

async function main() {
  mkdirSync(CACHE, { recursive: true });
  const fromCurated = process.argv.includes("--from-curated");
  let curated: CuratedDish[];
  const dropped: string[] = [];

  if (fromCurated) {
    curated = readJson<CuratedDish[]>(CURATED_OUT) ?? [];
    console.log(`Using ${curated.length} dishes from data/places.curated.json`);
  } else {
    const raw = await buildCandidates();

    writeJson(
      RAW_OUT,
      DISHES.map((dish) => ({
        id: dish.id,
        name: dish.name,
        price: dish.price,
        candidates: raw[dish.id].map(({ osmTags, ...rest }) => ({
          ...rest,
          osmTagsUsed: Object.fromEntries(
            Object.entries(osmTags).filter(([key]) => /^(name|name:vi|name:en|alt_name|brand|amenity|cuisine|takeaway|outdoor_seating|description|opening_hours|diet:.*|addr:.*)$/.test(key)),
          ),
        })),
      })),
    );

    curated = [];
    for (const dish of DISHES) {
      const picked = selectPlaces(raw[dish.id]);
      if (picked.length < MIN_PLACES) {
        dropped.push(`${dish.id} (${raw[dish.id].length} real places found)`);
        continue;
      }
      curated.push({
        id: dish.id,
        name: dish.name,
        emoji: dish.emoji,
        places: picked.map((candidate) => ({
          name: candidate.name,
          address: candidate.address,
          lat: candidate.lat,
          lng: candidate.lng,
          price: dish.price,
          tags: candidate.tags,
          ...(candidate.openingHours ? { openingHours: candidate.openingHours } : {}),
          source: candidate.source,
          osmId: candidate.osmId,
        })),
      });
    }
  }

  const credits: PhotoCredit[] = [];
  const kept: CuratedDish[] = [];
  for (const dish of curated) {
    const definition = DISHES.find((item) => item.id === dish.id);
    const credit = definition && (await loadPhoto(definition));
    if (!credit) {
      dropped.push(`${dish.id} (no photo)`);
      continue;
    }
    credits.push(credit);
    kept.push(dish);
  }

  if (!fromCurated) writeJson(CURATED_OUT, kept);

  console.log(`\nDishes: ${kept.length}`);
  for (const dish of kept) console.log(`  ${dish.id}: ${dish.places.length} places`);
  if (dropped.length > 0) console.log(`Dropped: ${dropped.join(", ")}`);

  const problems = check(kept, credits);
  if (problems.length > 0) {
    console.error(`\nCheck failed:\n  ${problems.join("\n  ")}`);
    process.exit(1);
  }
  console.log(`Check passed: ${kept.length} dishes, each with 3+ places in the bbox with an address, a photo and a credit.`);

  const payload = deckPayload(kept, credits);
  if (process.argv.includes("--emit-seed")) writeSeed(payload);
  if (process.argv.includes("--push")) await pushDeck(payload);
  if (!process.argv.includes("--emit-seed") && !process.argv.includes("--push")) {
    console.log("Nothing sent: add --push to update Supabase (or --emit-seed to write the seed migration).");
  }
}

await main();
