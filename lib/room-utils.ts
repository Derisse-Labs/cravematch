import type { Role } from "@/lib/types";

export function normalizeRoomCode(value: string) {
  const normalizedValue = value.trim().toUpperCase().replace(/[^A-Z0-9]/g, "");

  return normalizedValue.startsWith("FOOD") ? normalizedValue.slice(4) : normalizedValue;
}

const ROOM_LINK_PARAM = "room";

/** The link that drops a guest straight into the room (spec 0007). */
export function roomLink(roomCode: string) {
  return `${window.location.origin}/?${ROOM_LINK_PARAM}=${encodeURIComponent(roomCode)}`;
}

/**
 * Reads a room code from `?room=` and removes it from the address bar, so a refresh
 * or "Add to Home Screen" does not join again. Returns null when there is no valid code.
 */
export function takeRoomLinkCode(): string | null {
  const url = new URL(window.location.href);
  const raw = url.searchParams.get(ROOM_LINK_PARAM);
  if (raw === null) {
    return null;
  }

  url.searchParams.delete(ROOM_LINK_PARAM);
  window.history.replaceState(window.history.state, "", `${url.pathname}${url.search}${url.hash}`);

  const code = normalizeRoomCode(raw);
  return /^\d{4}$/.test(code) ? code : null;
}

export function isRole(value: unknown): value is Role {
  return value === "A" || value === "B";
}
