import { useCallback, useEffect, useState } from "react";

import { getSupabase } from "@/lib/supabase";
import type { FoodItem, FoodPlace } from "@/lib/types";

// The food deck lives in Supabase (spec 0007, ADR 0012). The last copy is kept in
// local storage so the app starts offline and a refresh mid-room finds the same dishes.
const CACHE_KEY = "cravematch-deck";

export type DeckStatus = "loading" | "ready" | "error";

function googleMapsUrl(name: string, address: string) {
  return "https://www.google.com/maps/search/?api=1&query=" + encodeURIComponent(`${name}, ${address}`);
}

export function readCachedDeck(): FoodItem[] | null {
  try {
    const value: unknown = JSON.parse(window.localStorage.getItem(CACHE_KEY) ?? "null");
    return Array.isArray(value) && value.length > 0 ? (value as FoodItem[]) : null;
  } catch {
    return null;
  }
}

export async function loadDeck(): Promise<FoodItem[]> {
  const { data, error } = await getSupabase().rpc("get_deck");

  if (error) {
    throw new Error(error.message);
  }

  const deck = (data as Array<Omit<FoodItem, "places"> & { places: Omit<FoodPlace, "googleMapsUrl">[] }>).map((food) => ({
    ...food,
    places: food.places.map((place) => ({ ...place, googleMapsUrl: googleMapsUrl(place.name, place.address) })),
  }));

  if (deck.length === 0) {
    throw new Error("The menu is empty.");
  }

  try {
    window.localStorage.setItem(CACHE_KEY, JSON.stringify(deck));
  } catch {
    // Storage full or blocked: the deck still works for this session.
  }

  return deck;
}

/**
 * The deck for this session. A fresh copy is fetched on start, but it replaces the
 * deck in use only while `canSwap` is true (the home screen), so a room never sees
 * its dishes change under it.
 */
export function useDeck(canSwap: boolean) {
  const [deck, setDeck] = useState<FoodItem[] | null>(readCachedDeck);
  const [fresh, setFresh] = useState<FoodItem[] | null>(null);
  const [failed, setFailed] = useState(false);

  const fetchDeck = useCallback(() => {
    setFailed(false);
    loadDeck().then(setFresh, (error: unknown) => {
      console.warn("CraveMatch: loading the deck failed.", error);
      setFailed(true);
    });
  }, []);

  useEffect(() => {
    fetchDeck();
  }, [fetchDeck]);

  useEffect(() => {
    if (fresh && (canSwap || deck === null)) {
      setDeck(fresh);
      setFresh(null);
    }
  }, [canSwap, deck, fresh]);

  const status: DeckStatus = deck ? "ready" : failed ? "error" : "loading";

  return { foods: deck ?? [], status, retry: fetchDeck };
}
