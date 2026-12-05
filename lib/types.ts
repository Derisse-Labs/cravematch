export type Role = "A" | "B";

export type Step = "home" | "preferences" | "swipe" | "match" | "result";

export type FoodPlace = {
  name: string;
  address: string;
  lat: number;
  lng: number;
  price: string;
  googleMapsUrl: string;
  tags?: string[];
  openingHours?: string;
  source?: "osm" | "overture" | "manual";
  // Recorded by the owner (spec 0008); unused until then.
  pricePaidK?: number;
  rating?: number;
  note?: string;
};

export type PhotoCredit = {
  author: string;
  license: string;
  sourceUrl: string;
};

export type FoodItem = {
  id: string;
  name: string;
  emoji: string;
  image: string;
  // Absent for the owner's own photos, which need no credit.
  photoCredit?: PhotoCredit;
  places: FoodPlace[];
};

export type RankedFoodPlace = FoodPlace & {
  distanceMeters: number;
  distanceLabel: string;
  priceTier: 1 | 2 | 3;
  tags: string[];
};

export type RoomState = {
  roomId: string;
  roomCode: string;
  playerA: string[];
  playerB: string[];
  match: string | null;
  placePrompt: string;
  preferencesReady: boolean;
  hasGuest: boolean;
};

export type RoomJoinResponse = {
  roomId: string;
  roomCode: string;
  role: Role;
};
