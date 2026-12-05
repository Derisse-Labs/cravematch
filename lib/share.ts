import { roomLink } from "@/lib/room-utils";

export type ShareResult = "shared" | "copied" | "cancelled" | "failed";

/** Shares a link that joins the room (spec 0007), falling back to copying the link. */
export async function shareRoomCode(roomCode: string): Promise<ShareResult> {
  const url = roomLink(roomCode);

  if (typeof navigator.share === "function") {
    try {
      await navigator.share({
        title: "CraveMatch",
        text: `Join my CraveMatch room ${roomCode}`,
        url,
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
    await navigator.clipboard.writeText(url);
    return "copied";
  } catch {
    return "failed";
  }
}
