/**
 * Queue logic behind lib/offlineQueue.tsx. Pure and import-free so tests/ can
 * run it in plain Node.
 */

const BASE_DELAY_MS = 5_000;
const MAX_DELAY_MS = 5 * 60_000;

/** Exponential backoff: 5 s, 10 s, 20 s ... capped at 5 min. */
export function backoffMs(retryCount: number): number {
  return Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** Math.min(retryCount, 10));
}

export function isNetworkError(e: unknown): boolean {
  const msg = String((e as any)?.message ?? e ?? "");
  return /network|fetch|timed? ?out|offline|connection/i.test(msg);
}

export type QueueEntry = { clientId: string; retryCount: number; lastError?: string };

/**
 * Try every queued meal once, oldest first. The queue can change while a meal
 * is being sent (the user logs or deletes another one), so every write goes
 * through `update`, which edits the latest queue, never a copy taken earlier.
 *
 * No connection: stop, the rest would fail too. Any other error: mark that meal
 * and carry on, so one rejected meal can't hold back the ones behind it.
 */
export async function drainQueue<T extends QueueEntry>(io: {
  read: () => T[];
  update: (edit: (latest: T[]) => T[]) => Promise<void>;
  send: (entry: T) => Promise<unknown>;
  /** The meal was deleted on the phone while it was being sent. */
  onOrphan: (entry: T) => Promise<unknown>;
  /** Runs after a send and before the meal leaves the queue. */
  onSent?: (entry: T) => void;
}): Promise<{ failed: T | null }> {
  const tried = new Set<string>();
  let failed: T | null = null;
  for (;;) {
    const entry = io.read().find((e) => !tried.has(e.clientId));
    if (!entry) return { failed };
    tried.add(entry.clientId);
    try {
      await io.send(entry);
    } catch (e: any) {
      const marked = { ...entry, retryCount: entry.retryCount + 1, lastError: e?.message ?? String(e) };
      if (!failed || marked.retryCount < failed.retryCount) failed = marked;
      await io.update((q) => q.map((x) => (x.clientId === entry.clientId ? marked : x)));
      if (isNetworkError(e)) return { failed };
      continue;
    }
    if (io.read().some((e) => e.clientId === entry.clientId)) {
      io.onSent?.(entry);
      await io.update((q) => q.filter((x) => x.clientId !== entry.clientId));
    } else {
      await io.onOrphan(entry);
    }
  }
}
