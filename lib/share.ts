export type ShareResult = "shared" | "copied" | "cancelled" | "failed";

/** Shares the room code with the Web Share API, falling back to copying it. */
export async function shareRoomCode(roomCode: string): Promise<ShareResult> {
  if (typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: "CraveMatch",
        text: `Join my CraveMatch room: ${roomCode}`,
        url: window.location.origin,
      });
      return "shared";
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") {
        return "cancelled";
      }
      // Otherwise fall through to the clipboard.
    }
  }

  try {
    await navigator.clipboard.writeText(roomCode);
    return "copied";
  } catch {
    return "failed";
  }
}
