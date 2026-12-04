type HapticKind = "tap" | "success";

const PATTERNS: Record<HapticKind, number | number[]> = {
  tap: 10,
  success: [14, 70, 22],
};

/** Short vibration where the browser supports it (Android Chrome); a no-op elsewhere. */
export function haptic(kind: HapticKind = "tap") {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") {
    return;
  }

  try {
    navigator.vibrate(PATTERNS[kind]);
  } catch {
    // Some browsers throw without a user gesture; haptics are optional.
  }
}
