import React, {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useState,
  useCallback,
} from "react";
import { AppState } from "react-native";
import * as WebBrowser from "expo-web-browser";
import * as Linking from "expo-linking";
import type { Session, User } from "@supabase/supabase-js";
import { isRecoveryLink, parseAuthLink } from "./authLink";
import { readSavedSession, supabase } from "./supabase";

WebBrowser.maybeCompleteAuthSession();

export type AppUser = User & {
  full_name?: string | null;
  ckd_stage?: string | null;
  weight_kg?: number | null;
  height_cm?: number | null;
  age?: number | null;
  gender?: string | null;
  has_diabetes?: boolean;
  has_hypertension?: boolean;
  activity_level?: string | null;
  dietary_preference?: string | null;
  food_allergies?: string | null;
  latest_egfr?: number | null;
  diagnosis_date?: string | null;
};

type AuthCtx = {
  session: Session | null;
  user: AppUser | null;
  isLoadingAuth: boolean;
  isAuthenticated: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, metadata?: Record<string, any>) => Promise<void>;
  /** Signs in, or creates the account on first use. Does nothing if the user cancels. */
  signInWithGoogle: () => Promise<void>;
  /** Finish signing in from the link that opened the app. Safe to call twice with one link. */
  completeAuthLink: (url: string) => Promise<void>;
  /** Signed in through a password reset link and still has to choose a new password. */
  isRecovering: boolean;
  sendPasswordReset: (email: string) => Promise<void>;
  updatePassword: (newPassword: string) => Promise<void>;
  updateProfile: (patch: Partial<AppUser>) => Promise<void>;
  logout: () => Promise<void>;
};

const AuthContext = createContext<AuthCtx | undefined>(undefined);

function decorateUser(u: User | null | undefined): AppUser | null {
  if (!u) return null;
  const meta = u.user_metadata ?? {};
  return {
    ...u,
    full_name: meta.full_name ?? meta.name ?? null,
    ckd_stage: meta.ckd_stage != null ? String(meta.ckd_stage) : null,
    weight_kg: meta.weight_kg ?? null,
    height_cm: meta.height_cm ?? null,
    age: meta.age ?? null,
    gender: meta.gender ?? null,
    has_diabetes: meta.has_diabetes ?? false,
    has_hypertension: meta.has_hypertension ?? false,
    activity_level: meta.activity_level ?? null,
    dietary_preference: meta.dietary_preference ?? null,
    food_allergies: meta.food_allergies ?? null,
    latest_egfr: meta.latest_egfr ?? null,
    diagnosis_date: meta.diagnosis_date ?? null,
  };
}

const LINK_ERRORS: Record<string, string> = {
  otp_expired: "This link has expired or was already used. Please ask for a new one.",
};

/** A link's code works once, but the browser and the callback screen can both report it. */
let lastLink: { url: string; done: Promise<void> } | null = null;

async function openSession(url: string) {
  const link = parseAuthLink(url);
  if (link.type === "error") {
    if (link.code === "access_denied") return; // the user pressed Cancel at Google
    throw new Error(LINK_ERRORS[link.code] ?? "Sign-in didn't finish. Please try again.");
  }
  if (link.type === "none") throw new Error("Sign-in didn't finish. Please try again.");
  const { error } =
    link.type === "code"
      ? await supabase.auth.exchangeCodeForSession(link.code)
      : await supabase.auth.setSession(link);
  if (error) {
    console.log("[auth] link failed:", error.message);
    throw new Error("This link didn't work. Please try again on this phone.");
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoadingAuth, setIsLoadingAuth] = useState(true);
  const [isRecovering, setIsRecovering] = useState(false);

  useEffect(() => {
    let settled = false; // a real answer from Supabase beats the saved login
    readSavedSession().then((saved) => {
      if (!settled) setSession(saved);
      setIsLoadingAuth(false);
    });
    const { data: sub } = supabase.auth.onAuthStateChange(async (event, s) => {
      if (event === "INITIAL_SESSION" && !s) {
        // Signed out, or the login couldn't be renewed without a signal. Supabase
        // deletes the saved login only when the server rejects it.
        const saved = await readSavedSession();
        if (!settled) setSession(saved);
        return;
      }
      settled = true;
      setSession(s);
    });
    const appStateSub = AppState.addEventListener("change", (state) => {
      if (state === "active") supabase.auth.startAutoRefresh();
      else supabase.auth.stopAutoRefresh();
    });
    return () => {
      sub.subscription.unsubscribe();
      appStateSub.remove();
    };
  }, []);

  const signInWithEmail = useCallback(async (email: string, password: string) => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
  }, []);

  const signUpWithEmail = useCallback(async (email: string, password: string, metadata?: Record<string, any>) => {
    const { error } = await supabase.auth.signUp({
      email,
      password,
      options: metadata ? { data: metadata } : undefined,
    });
    if (error) throw error;
  }, []);

  const completeAuthLink = useCallback(async (url: string) => {
    if (lastLink?.url === url) return lastLink.done;
    const recovery = isRecoveryLink(url);
    if (recovery) setIsRecovering(true); // before the session, so the app doesn't skip to Home
    const done = openSession(url).catch((e) => {
      if (recovery) setIsRecovering(false);
      if (lastLink?.url === url) lastLink = null; // allow a retry after a dropped connection
      throw e;
    });
    lastLink = { url, done };
    return done;
  }, []);

  const signInWithGoogle = useCallback(async () => {
    const redirectTo = Linking.createURL("auth-callback");
    const { data, error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      // Always ask which account: families share phones.
      options: { redirectTo, skipBrowserRedirect: true, queryParams: { prompt: "select_account" } },
    });
    if (error || !data?.url) throw new Error("Google sign-in couldn't start. Please try again.");

    const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
    // Anything else is a cancel, or Android opening app/(auth)/auth-callback.tsx instead.
    if (result.type === "success") await completeAuthLink(result.url);
  }, [completeAuthLink]);

  const sendPasswordReset = useCallback(async (email: string) => {
    const redirectTo = Linking.createURL("reset-password");
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo,
    });
    if (error) throw error;
  }, []);

  const updatePassword = useCallback(async (newPassword: string) => {
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) throw error;
    setIsRecovering(false);
  }, []);

  const updateProfile = useCallback(async (patch: Partial<AppUser>) => {
    // Save to auth user_metadata
    const { error } = await supabase.auth.updateUser({ data: patch });
    if (error) throw error;
    const { data: sessionData } = await supabase.auth.getSession();
    setSession(sessionData.session);

    // Also sync to profiles table (non-blocking — table may not exist yet)
    const userId = sessionData.session?.user?.id;
    if (userId) {
      const row: Record<string, any> = {};
      const profileFields = [
        "full_name", "age", "gender", "weight_kg", "height_cm",
        "ckd_stage", "has_diabetes", "has_hypertension",
        "activity_level", "dietary_preference", "food_allergies",
        "latest_egfr", "diagnosis_date",
      ];
      for (const key of profileFields) {
        if (key in patch) row[key] = (patch as any)[key];
      }
      if (Object.keys(row).length > 0) {
        const { error: pErr } = await supabase
          .from("profiles")
          .upsert({ id: userId, ...row });
        if (pErr) console.log("[profiles] upsert failed:", pErr.message);
      }
    }
  }, []);

  const logout = useCallback(async () => {
    setIsRecovering(false);
    await supabase.auth.signOut();
  }, []);

  const value = useMemo<AuthCtx>(
    () => ({
      session,
      user: decorateUser(session?.user),
      isLoadingAuth,
      isAuthenticated: !!session,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      completeAuthLink,
      isRecovering,
      sendPasswordReset,
      updatePassword,
      updateProfile,
      logout,
    }),
    [
      session,
      isLoadingAuth,
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      completeAuthLink,
      isRecovering,
      sendPasswordReset,
      updatePassword,
      updateProfile,
      logout,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within an AuthProvider");
  return ctx;
}
