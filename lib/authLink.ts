/**
 * Reads the link Supabase opens the app with after Google sign-in or from a
 * password reset email. Pure and import-free so tests/ can run it in Node.
 */
export type AuthLink =
  | { type: "code"; code: string }
  | { type: "tokens"; access_token: string; refresh_token: string }
  | { type: "error"; code: string }
  | { type: "none" };

export function parseAuthLink(url: string): AuthLink {
  const [beforeHash, hash = ""] = url.split("#");
  const params = new URLSearchParams(beforeHash.split("?")[1] ?? "");
  new URLSearchParams(hash).forEach((v, k) => params.set(k, v));

  if (params.get("error")) return { type: "error", code: params.get("error_code") || params.get("error")! };
  const code = params.get("code");
  if (code) return { type: "code", code };
  const access_token = params.get("access_token");
  const refresh_token = params.get("refresh_token");
  if (access_token && refresh_token) return { type: "tokens", access_token, refresh_token };
  return { type: "none" };
}

export const isRecoveryLink = (url: string) => /reset-password/.test(url.split(/[?#]/)[0]);
