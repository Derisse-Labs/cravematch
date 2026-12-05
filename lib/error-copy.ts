const OFFLINE_COPY = "No connection. Check your internet and try again.";

// What each browser's fetch throws when the network is down: Chrome, Safari, Firefox, Node/undici.
const NETWORK_FAILURE = /failed to fetch|load failed|networkerror|network request failed|fetch failed/i;

/** Turn raw error messages from the session into copy a person can act on. */
export function errorCopy(message: string) {
  if (!message) {
    return "";
  }
  return NETWORK_FAILURE.test(message) ? OFFLINE_COPY : message;
}
