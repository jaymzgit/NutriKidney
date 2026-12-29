/**
 * Pure helpers for the sign-in screens. Only type imports, so tests/ can run
 * this file in plain Node.
 */
import type { Parsed } from "./parseInput";

export const PASSWORD_MIN = 8;

export function parseNewPassword(text: string): Parsed<string> {
  if (!text) return { ok: false, error: "Choose a password." };
  const missing = PASSWORD_MIN - text.length;
  if (missing > 0) {
    return { ok: false, error: `Add ${missing} more character${missing === 1 ? "" : "s"}.` };
  }
  // The server hashes at most 72 bytes and refuses anything longer.
  if (encodeURIComponent(text).replace(/%../g, "x").length > 72) {
    return { ok: false, error: "This password is too long. Use 72 characters or fewer." };
  }
  return { ok: true, value: text };
}

/** For logging in: older accounts may have a shorter password, so only empty is wrong. */
export const parseCurrentPassword = (text: string): Parsed<string> =>
  text ? { ok: true, value: text } : { ok: false, error: "Enter your password." };

export type AuthErrorKind =
  | "credentials" | "unconfirmed" | "exists" | "password" | "email" | "expired" | "rate" | "network" | "unknown";

const MESSAGES: Record<AuthErrorKind, string> = {
  credentials: "That email and password do not match. Check both, or reset your password.",
  unconfirmed: "Confirm your email first. Open the link we sent you, then log in.",
  exists: "There is already an account with this email. Log in instead, or reset your password.",
  password: "That password is too easy to guess. Try a longer one with letters and numbers.",
  email: "We could not use that email address. Check the spelling.",
  expired: "This link has expired or was already used. Ask for a new one.",
  rate: "Too many tries. Wait a few minutes, then try again.",
  network: "No internet connection. Check it and try again.",
  unknown: "Something went wrong. Please try again.",
};

/** Turn a Supabase error into words for the user. Raw server text never reaches the screen. */
export function authError(e: unknown): { kind: AuthErrorKind; message: string } {
  const { code = "", message = "", name = "", status } = (e ?? {}) as Record<string, any>;
  const kind = classify(String(code), String(message), String(name), status);
  if (code === "same_password") {
    return { kind, message: "That is your current password. Choose a different one." };
  }
  return { kind, message: MESSAGES[kind] };
}

function classify(code: string, message: string, name: string, status?: number): AuthErrorKind {
  if (code === "invalid_credentials" || /invalid login/i.test(message)) return "credentials";
  if (code === "email_not_confirmed" || /not confirmed/i.test(message)) return "unconfirmed";
  if (code === "user_already_exists" || code === "email_exists" || /already registered/i.test(message)) return "exists";
  if (code === "weak_password" || code === "same_password") return "password";
  if (code === "email_address_invalid") return "email";
  if (code === "otp_expired" || /session.*(missing|expired|not found)|refresh token/i.test(message)) return "expired";
  if (status === 429 || /rate_limit/.test(code)) return "rate";
  if (/network|failed to fetch|connection|offline|timed out/i.test(message)) return "network";
  if (name === "AuthRetryableFetchError" && !status) return "network";
  return "unknown";
}
