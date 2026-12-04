import { createClient, type SupabaseClient } from "@supabase/supabase-js";

let client: SupabaseClient<any, "cravematch"> | null = null;
let sessionPromise: Promise<string> | null = null;

// Created lazily so the UI still renders when the env vars are missing.
export function getSupabase() {
  if (client) {
    return client;
  }

  const url = import.meta.env.VITE_SUPABASE_URL;
  const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY;

  if (!url || !anonKey) {
    throw new Error("Supabase is not configured.");
  }

  client = createClient<any, "cravematch">(url, anonKey, { db: { schema: "cravematch" } });
  client.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_OUT") {
      sessionPromise = null;
    }
  });
  return client;
}

// Every player is an anonymous Supabase user; the session persists in localStorage.
// Resolves to the signed-in user's id.
export function ensureSession() {
  sessionPromise ??= (async () => {
    const supabase = getSupabase();
    const { data } = await supabase.auth.getSession();

    if (data.session) {
      return data.session.user.id;
    }

    const { data: signIn, error } = await supabase.auth.signInAnonymously();

    if (error || !signIn.user) {
      throw new Error(error?.message ?? "Unable to sign in.");
    }

    return signIn.user.id;
  })().catch((error: unknown) => {
    sessionPromise = null;
    throw error;
  });

  return sessionPromise;
}
