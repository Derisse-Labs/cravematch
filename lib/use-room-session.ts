import { useCallback, useEffect, useMemo, useState } from "react";

import { foods } from "@/lib/foods";
import { getPlacePreferenceSummary, rankPlaces } from "@/lib/place-ranking";
import {
  createRoomRequest,
  getRoomStateRequest,
  joinRoomRequest,
  leaveRoomRequest,
  likeFoodRequest,
  saveRoomPreferencesRequest,
  subscribeToRoom,
} from "@/lib/room-client";
import { normalizeRoomCode } from "@/lib/room-utils";
import { ensureSession } from "@/lib/supabase";
import type { FoodItem, Role, Step } from "@/lib/types";

const ROOM_ID_KEY = "cravematch-roomId";
const ROOM_CODE_KEY = "cravematch-roomCode";
const ROLE_KEY = "cravematch-role";
const FALLBACK_POLL_MS = 10_000;

export function useRoomSession() {
  const [roomId, setRoomId] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [role, setRole] = useState<Role | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [match, setMatch] = useState<string | null>(null);
  const [placePrompt, setPlacePrompt] = useState("");
  const [preferencesReady, setPreferencesReady] = useState(false);
  const [step, setStep] = useState<Step>("home");
  const [joinCode, setJoinCode] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // currentIndex === foods.length means the player has seen every dish (spec 0002).
  const currentFood: FoodItem | null = foods[currentIndex] ?? null;
  const nextFood: FoodItem | undefined = foods[currentIndex + 1];
  const isDeckFinished = currentFood === null;

  const matchedFood = useMemo(
    () => foods.find((food) => food.id === match) ?? null,
    [match],
  );

  const rankedPlaces = useMemo(
    () => (matchedFood ? rankPlaces(matchedFood.places, placePrompt) : []),
    [matchedFood, placePrompt],
  );

  const placePreferenceSummary = useMemo(() => getPlacePreferenceSummary(placePrompt), [placePrompt]);

  const advanceFood = useCallback(() => {
    setCurrentIndex((index) => Math.min(index + 1, foods.length));
  }, []);

  const restartDeck = useCallback(() => {
    setError("");
    setCurrentIndex(0);
  }, []);

  const clearStoredSession = useCallback(() => {
    window.localStorage.removeItem(ROOM_ID_KEY);
    window.localStorage.removeItem(ROOM_CODE_KEY);
    window.localStorage.removeItem(ROLE_KEY);
  }, []);

  const resetToHome = useCallback((nextError = "") => {
    setRoomId("");
    setRoomCode("");
    setRole(null);
    setMatch(null);
    setPlacePrompt("");
    setPreferencesReady(false);
    setCurrentIndex(0);
    setJoinCode("");
    setError(nextError);
    setStep("home");
    clearStoredSession();
  }, [clearStoredSession]);

  const createRoomSession = useCallback(async () => {
    try {
      setIsLoading(true);
      setError("");

      const response = await createRoomRequest();

      setRoomId(response.roomId);
      setRoomCode(response.roomCode);
      setRole(response.role);
      setCurrentIndex(0);
      setMatch(null);
      setPlacePrompt("");
      setPreferencesReady(false);
      setStep("preferences");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to create room.");
    } finally {
      setIsLoading(false);
    }
  }, []);

  const joinRoomSession = useCallback(async () => {
    try {
      setIsLoading(true);
      setError("");

      const normalizedCode = normalizeRoomCode(joinCode);
      const response = await joinRoomRequest(normalizedCode);

      setRoomId(response.roomId);
      setRoomCode(response.roomCode);
      setRole(response.role);
      setCurrentIndex(0);
      setMatch(null);
      setPlacePrompt("");
      setPreferencesReady(false);
      setStep("swipe");
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to join room.");
    } finally {
      setIsLoading(false);
    }
  }, [joinCode]);

  const likeCurrentFood = useCallback(async () => {
    if (!roomId || !role || !currentFood) {
      return;
    }

    setError("");
    const selectedFoodId = currentFood.id;
    advanceFood();

    try {
      const room = await likeFoodRequest(roomId, selectedFoodId);

      if (room?.match) {
        setMatch(room.match);
        setPlacePrompt(room.placePrompt);
        setPreferencesReady(room.preferencesReady);
        setStep("match");
      }
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Unable to save like.");
    }
  }, [advanceFood, currentFood, role, roomId]);

  const skipCurrentFood = useCallback(async () => {
    setError("");
    advanceFood();
  }, [advanceFood]);

  const showResults = useCallback(() => {
    setStep("result");
  }, []);

  const savePlacePreferences = useCallback(
    async (prompt: string) => {
      if (!roomId || role !== "A") {
        return;
      }

      try {
        setIsLoading(true);
        setError("");

        const room = await saveRoomPreferencesRequest(roomId, prompt);

        setPlacePrompt(room.placePrompt);
        setPreferencesReady(room.preferencesReady);
        setStep("swipe");
      } catch (requestError) {
        setError(requestError instanceof Error ? requestError.message : "Unable to save preferences.");
      } finally {
        setIsLoading(false);
      }
    },
    [role, roomId],
  );

  const skipPlacePreferences = useCallback(async () => {
    await savePlacePreferences("");
  }, [savePlacePreferences]);

  const leaveRoom = useCallback(async () => {
    if (roomId && role) {
      try {
        await leaveRoomRequest(roomId);
      } catch {
        // Local exit should still work even if the room has already disappeared.
      }
    }

    resetToHome();
  }, [resetToHome, role, roomId]);

  const updateJoinCode = useCallback((value: string) => {
    setJoinCode(normalizeRoomCode(value));
  }, []);

  useEffect(() => {
    // Sign in anonymously up front; room actions retry this if it fails here.
    ensureSession().catch((sessionError: unknown) => {
      console.warn("CraveMatch: Supabase sign-in failed.", sessionError);
    });
  }, []);

  useEffect(() => {
    const storedRoomId = window.localStorage.getItem(ROOM_ID_KEY);
    const storedRoomCode = window.localStorage.getItem(ROOM_CODE_KEY);
    const storedRole = window.localStorage.getItem(ROLE_KEY);

    if (!storedRoomId || !storedRoomCode || (storedRole !== "A" && storedRole !== "B")) {
      return;
    }

    setRoomId(storedRoomId);
    setRoomCode(storedRoomCode);
    setRole(storedRole);
    setStep("swipe");
  }, []);

  useEffect(() => {
    if (!roomId || !roomCode || !role) {
      clearStoredSession();
      return;
    }

    window.localStorage.setItem(ROOM_ID_KEY, roomId);
    window.localStorage.setItem(ROOM_CODE_KEY, roomCode);
    window.localStorage.setItem(ROLE_KEY, role);
  }, [clearStoredSession, role, roomCode, roomId]);

  useEffect(() => {
    if (!roomId || !role || (step !== "preferences" && step !== "swipe")) {
      return;
    }

    let active = true;
    let running = false;
    let queued = false;
    let debounceId: number | undefined;

    const syncRoomState = async () => {
      if (running) {
        queued = true;
        return;
      }

      running = true;

      try {
        const room = await getRoomStateRequest(roomId);

        if (!active) {
          return;
        }

        if (!room) {
          resetToHome("Room expired. Create a new room.");
          return;
        }

        setPlacePrompt(room.placePrompt);
        setPreferencesReady(room.preferencesReady);

        if (room.match) {
          setMatch(room.match);
          setStep("match");
          return;
        }

        if (role === "A") {
          setStep(room.preferencesReady ? "swipe" : "preferences");
        }
      } catch (requestError) {
        if (!active) {
          return;
        }

        setError(requestError instanceof Error ? requestError.message : "Unable to sync room.");
      } finally {
        running = false;

        if (queued && active) {
          queued = false;
          void syncRoomState();
        }
      }
    };

    // Realtime events arrive in bursts (e.g. a like plus the match update), so coalesce them.
    const scheduleSync = () => {
      window.clearTimeout(debounceId);
      debounceId = window.setTimeout(() => void syncRoomState(), 150);
    };

    void syncRoomState();

    let unsubscribe = () => {};

    try {
      unsubscribe = subscribeToRoom(roomId, scheduleSync);
    } catch {
      // Without realtime the fallback poll below still keeps the room in sync.
    }

    const intervalId = window.setInterval(() => void syncRoomState(), FALLBACK_POLL_MS);

    return () => {
      active = false;
      window.clearTimeout(debounceId);
      window.clearInterval(intervalId);
      unsubscribe();
    };
  }, [resetToHome, role, roomId, step]);

  return {
    roomCode,
    role,
    currentFood,
    nextFood,
    isDeckFinished,
    restartDeck,
    matchedFood,
    rankedPlaces,
    step,
    joinCode,
    placePrompt,
    placePreferenceSummary,
    preferencesReady,
    error,
    isLoading,
    createRoomSession,
    joinRoomSession,
    likeCurrentFood,
    skipCurrentFood,
    savePlacePreferences,
    skipPlacePreferences,
    showResults,
    leaveRoom,
    updateJoinCode,
  };
}
