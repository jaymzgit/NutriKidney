/**
 * Offline meal logging (PLAN.md 6.1–6.4).
 *
 * logMeal() always gives the meal a client UUID. If the phone is offline, or
 * the insert fails with a network error, the meal is queued in AsyncStorage
 * (per user) and shown straight away as "waiting to sync". The queue flushes
 * FIFO on reconnect, on app foreground and on a capped exponential backoff.
 * createMeal() is idempotent by id, so a meal syncs exactly once and is
 * never dropped silently — failures stay in the queue with their last error.
 */
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { AppState } from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import NetInfo from "@react-native-community/netinfo";
import * as Crypto from "expo-crypto";
import { createMeal, type CreateMealInput } from "./mealsRepo";
import { useAuth } from "./AuthContext";

export type PendingMeal = {
  clientId: string;
  payload: CreateMealInput & { id: string; logged_at: string };
  createdAt: string;
  retryCount: number;
  lastError?: string;
};

const queueKey = (uid: string) => `pending_meals_${uid}`;
const BASE_DELAY_MS = 5_000;
const MAX_DELAY_MS = 5 * 60_000;

/** Exponential backoff: 5 s, 10 s, 20 s … capped at 5 min. */
export function backoffMs(retryCount: number): number {
  return Math.min(MAX_DELAY_MS, BASE_DELAY_MS * 2 ** Math.min(retryCount, 10));
}

/**
 * Send queued meals oldest-first. Stops at the first failure (keeping order)
 * and marks that meal with the error. Calls `save` after every change so a
 * crash mid-flush never loses or double-counts a meal.
 */
export async function drainQueue(
  queue: PendingMeal[],
  send: (p: PendingMeal["payload"]) => Promise<unknown>,
  save: (q: PendingMeal[]) => Promise<void>
): Promise<{ remaining: PendingMeal[]; failed: PendingMeal | null }> {
  let q = queue;
  while (q.length > 0) {
    const head = q[0];
    try {
      await send(head.payload);
      q = q.slice(1);
      await save(q);
    } catch (e: any) {
      const failed = { ...head, retryCount: head.retryCount + 1, lastError: e?.message ?? String(e) };
      q = [failed, ...q.slice(1)];
      await save(q);
      return { remaining: q, failed };
    }
  }
  return { remaining: q, failed: null };
}

export function isNetworkError(e: unknown): boolean {
  const msg = String((e as any)?.message ?? e ?? "");
  return /network|fetch|timed? ?out|offline|connection/i.test(msg);
}

type Ctx = {
  isOnline: boolean;
  pending: PendingMeal[];
  syncing: boolean;
  /** Save a meal now if online, else queue it. Returns the meal id and whether it was queued. */
  logMeal: (input: CreateMealInput) => Promise<{ id: string; queued: boolean }>;
  retryNow: () => void;
  /** Drop a queued meal the user deleted before it synced. */
  removePending: (clientId: string) => Promise<void>;
};

const OfflineContext = createContext<Ctx | undefined>(undefined);

export function OfflineSyncProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const uid = user?.id;
  const [isOnline, setOnline] = useState(true);
  const [pending, setPending] = useState<PendingMeal[]>([]);
  const [syncing, setSyncing] = useState(false);
  const queueRef = useRef<PendingMeal[]>([]);
  const flushing = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const persist = useCallback(
    async (next: PendingMeal[]) => {
      queueRef.current = next;
      setPending(next);
      if (uid) await AsyncStorage.setItem(queueKey(uid), JSON.stringify(next));
    },
    [uid]
  );

  const flush = useCallback(async () => {
    if (!uid || flushing.current || queueRef.current.length === 0) return;
    flushing.current = true;
    setSyncing(true);
    if (timer.current) clearTimeout(timer.current);
    try {
      const { failed } = await drainQueue(queueRef.current, createMeal, persist);
      if (failed) timer.current = setTimeout(() => flush(), backoffMs(failed.retryCount));
    } finally {
      flushing.current = false;
      setSyncing(false);
    }
  }, [uid, persist]);

  // Load this user's queue, then try to send it.
  useEffect(() => {
    queueRef.current = [];
    setPending([]);
    if (!uid) return;
    AsyncStorage.getItem(queueKey(uid))
      .then((v) => {
        const q: PendingMeal[] = v ? JSON.parse(v) : [];
        queueRef.current = q;
        setPending(q);
        flush();
      })
      .catch(() => {});
  }, [uid, flush]);

  // Connectivity + foreground triggers.
  useEffect(() => {
    const unsub = NetInfo.addEventListener((s) => {
      const online = !!s.isConnected && s.isInternetReachable !== false;
      setOnline(online);
      if (online) flush();
    });
    const sub = AppState.addEventListener("change", (st) => {
      if (st === "active") flush();
    });
    return () => {
      unsub();
      sub.remove();
      if (timer.current) clearTimeout(timer.current);
    };
  }, [flush]);

  const enqueue = useCallback(
    async (payload: PendingMeal["payload"], err?: string) => {
      const item: PendingMeal = {
        clientId: payload.id,
        payload,
        createdAt: new Date().toISOString(),
        retryCount: 0,
        lastError: err,
      };
      await persist([...queueRef.current, item]);
    },
    [persist]
  );

  const logMeal = useCallback<Ctx["logMeal"]>(
    async (input) => {
      const payload = {
        ...input,
        id: input.id ?? Crypto.randomUUID(),
        logged_at: input.logged_at ?? new Date().toISOString(),
      };
      if (!isOnline) {
        await enqueue(payload);
        return { id: payload.id, queued: true };
      }
      try {
        await createMeal(payload);
        return { id: payload.id, queued: false };
      } catch (e: any) {
        if (!isNetworkError(e)) throw e;
        await enqueue(payload, e?.message);
        return { id: payload.id, queued: true };
      }
    },
    [isOnline, enqueue]
  );

  const removePending = useCallback(
    (clientId: string) => persist(queueRef.current.filter((p) => p.clientId !== clientId)),
    [persist]
  );

  const value = useMemo<Ctx>(
    () => ({ isOnline, pending, syncing, logMeal, retryNow: flush, removePending }),
    [isOnline, pending, syncing, logMeal, flush, removePending]
  );

  return <OfflineContext.Provider value={value}>{children}</OfflineContext.Provider>;
}

export function useOfflineSync() {
  const ctx = useContext(OfflineContext);
  if (!ctx) throw new Error("useOfflineSync must be used within OfflineSyncProvider");
  return ctx;
}
