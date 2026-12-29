import "react-native-url-polyfill/auto";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { createClient, type Session } from "@supabase/supabase-js";
import * as Crypto from "expo-crypto";

// React Native has no Web Crypto. Supabase uses these two for the one-time code
// (PKCE) login and otherwise falls back to weaker ones.
const g = globalThis as any;
if (!g.crypto?.subtle) {
  g.crypto = {
    ...g.crypto,
    getRandomValues: Crypto.getRandomValues,
    subtle: { digest: (_: string, data: BufferSource) => Crypto.digest(Crypto.CryptoDigestAlgorithm.SHA256, data) },
  };
}

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL!;
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY!;

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    "Missing EXPO_PUBLIC_SUPABASE_URL or EXPO_PUBLIC_SUPABASE_ANON_KEY in .env"
  );
}

/** Supabase's own default name, written out so the app can read the saved login itself. */
const SESSION_KEY = `sb-${(supabaseUrl ?? "").replace(/^https?:\/\//, "").split(/[.:/]/)[0]}-auth-token`;

export const supabase = createClient(supabaseUrl, supabaseAnonKey, {
  auth: {
    storage: AsyncStorage,
    storageKey: SESSION_KEY,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    // The return link carries a one-time code, never the login tokens.
    flowType: "pkce",
  },
});

/**
 * The login saved on this phone, even when its one-hour token has run out.
 * supabase.auth.getSession() renews it over the network first, so the app would
 * open slowly, or show the login screen, without a signal. Use it to decide what
 * to show; every request still gets a renewed token from getSession().
 */
export async function readSavedSession(): Promise<Session | null> {
  try {
    const saved = JSON.parse((await AsyncStorage.getItem(SESSION_KEY)) ?? "null");
    return saved?.user?.id && saved.refresh_token ? saved : null;
  } catch {
    return null;
  }
}
