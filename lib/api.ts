import { supabase } from "./supabase";

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? "http://localhost:8000";

/** Error with the HTTP status, so callers can tell "server said no" from "no network". */
export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

type RequestOptions = {
  /** Cancels the request, e.g. from a Cancel button. */
  signal?: AbortSignal;
  /** Gives up after this long. Default 60 s: a sleeping server needs up to a minute to wake. */
  timeoutMs?: number;
};

/** fetch() with the user's token, a time limit and an optional cancel signal. */
async function send(path: string, init: RequestInit, { signal, timeoutMs = 60_000 }: RequestOptions) {
  const { data } = await supabase.auth.getSession();
  const token = data.session?.access_token;
  const headers = new Headers(init.headers as HeadersInit);
  if (token) headers.set("Authorization", `Bearer ${token}`);

  const controller = new AbortController();
  let timedOut = false;
  const timer = setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, timeoutMs);
  const cancel = () => controller.abort();
  if (signal?.aborted) cancel();
  signal?.addEventListener("abort", cancel);
  try {
    return await fetch(`${BASE_URL}${path}`, { ...init, headers, signal: controller.signal });
  } catch (e) {
    if (timedOut) throw new Error("Request timed out");
    throw e;
  } finally {
    clearTimeout(timer);
    signal?.removeEventListener("abort", cancel);
  }
}

/** True when the user cancelled, so the screen should stay quiet. */
export const isCancelled = (e: unknown) => (e as any)?.name === "AbortError";

/** What to tell the user. Server text and status codes never reach the screen. */
export function friendlyError(e: unknown): string {
  const status = e instanceof ApiError ? e.status : 0;
  if (status === 401) return "Your session has ended. Please log in again.";
  if (status === 429) return "You've reached the hourly limit. Please try again later.";
  if (status === 413) return "That file is too large. Please try a smaller one.";
  if (status >= 500) return "The server is busy right now. Please try again in a minute.";
  if (/timed out/i.test(String((e as any)?.message))) return "This is taking too long. Please try again.";
  if (/network|fetch|connection|offline/i.test(String((e as any)?.message)))
    return "No internet connection. Check it and try again.";
  return "Something went wrong. Please try again.";
}

export async function apiFetch<T = unknown>(
  path: string,
  init: RequestInit = {},
  options: RequestOptions = {}
): Promise<T> {
  const headers = new Headers(init.headers as HeadersInit);
  headers.set("Content-Type", "application/json");
  const res = await send(path, { ...init, headers }, options);
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new ApiError(res.status, `API ${res.status} ${res.statusText}: ${body}`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  get: <T = unknown>(path: string, options?: RequestOptions) => apiFetch<T>(path, {}, options),
  post: <T = unknown>(path: string, body: unknown, options?: RequestOptions) =>
    apiFetch<T>(path, { method: "POST", body: JSON.stringify(body) }, options),
  put: <T = unknown>(path: string, body: unknown, options?: RequestOptions) =>
    apiFetch<T>(path, { method: "PUT", body: JSON.stringify(body) }, options),
  del: <T = unknown>(path: string, options?: RequestOptions) => apiFetch<T>(path, { method: "DELETE" }, options),
};

/**
 * Multipart upload (field name `file`). Content-Type is left unset so fetch
 * adds the multipart boundary itself.
 */
export async function apiUpload<T = unknown>(
  path: string,
  file: { uri: string; name: string; type: string },
  options: RequestOptions = {}
): Promise<T> {
  const form = new FormData();
  form.append("file", file as any);
  const res = await send(path, { method: "POST", body: form }, options);
  if (!res.ok) {
    let detail = res.statusText;
    try {
      detail = (await res.json()).detail ?? detail;
    } catch {}
    throw new ApiError(res.status, String(detail));
  }
  return res.json() as Promise<T>;
}
