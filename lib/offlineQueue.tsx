/**
 * Meal logging queue (PLAN.md 6.1-6.4).
 *
 * logMeal() saves the meal on the phone first (AsyncStorage, per user) with a
 * client UUID and returns at once, so it shows in every total straight away.
 * The upload runs in the background and again on reconnect, on app foreground
 * and on a capped backoff. createMeal() is idempotent by id, so a retried meal
 * syncs exactly once, and a failed one stays queued with its last error.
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
import { createMeal, currentUserId, deleteMeal, type CreateMealInput } from "./mealsRepo";
import { useAuth } from "./AuthContext";
import { addSyncedMeal } from "./mealsStore";
import { backoffMs, drainQueue } from "./queueCore";

export type PendingMeal = {
  clientId: string;
  payload: CreateMealInput & { id: string; logged_at: string };
  createdAt: string;
  retryCount: number;
  lastError?: string;
};

const queueKey = (uid: string) => `pending_meals_${uid}`;
type Ctx = {
  isOnline: boolean;
  pending: PendingMeal[];
  syncing: boolean;
  /** Save a meal on the phone and upload it in the background. `queued` is true when offline, so it syncs later. */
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

  const uidRef = useRef(uid);
  uidRef.current = uid;

  /** Edit the latest queue, on screen and on the phone. */
  const update = useCallback(
    async (edit: (latest: PendingMeal[]) => PendingMeal[]) => {
      if (!uid || uidRef.current !== uid) return;
      const next = edit(queueRef.current);
      queueRef.current = next;
      setPending(next);
      await AsyncStorage.setItem(queueKey(uid), JSON.stringify(next));
    },
    [uid]
  );

  const flush = useCallback(async () => {
    if (!uid || flushing.current || queueRef.current.length === 0) return;
    flushing.current = true;
    setSyncing(true);
    if (timer.current) clearTimeout(timer.current);
    try {
      const { failed } = await drainQueue<PendingMeal>({
        read: () => (uidRef.current === uid ? queueRef.current : []),
        update,
        send: async (p) => {
          // Never save one person's meal to the account that signed in after them.
          if ((await currentUserId()) !== uid) throw new Error("Connection changed: signed in as someone else");
          await createMeal(p.payload);
        },
        onSent: (p) => addSyncedMeal(uid, p.payload),
        // After a sign out the meal is still in that user's saved queue, so leave the server copy.
        onOrphan: (p) => (uidRef.current === uid ? deleteMeal(p.clientId).catch(() => {}) : Promise.resolve()),
      });
      if (failed && uidRef.current === uid) timer.current = setTimeout(() => flush(), backoffMs(failed.retryCount));
    } finally {
      flushing.current = false;
      setSyncing(false);
    }
  }, [uid, update]);

  // Load this user's queue, then try to send it.
  useEffect(() => {
    queueRef.current = [];
    setPending([]);
    if (!uid) return;
    AsyncStorage.getItem(queueKey(uid))
      .then(async (v) => {
        const saved: PendingMeal[] = v ? JSON.parse(v) : [];
        // Keep anything logged while the saved queue was still loading.
        await update((now) => [...saved.filter((s) => !now.some((n) => n.clientId === s.clientId)), ...now]);
        flush();
      })
      .catch(() => {});
  }, [uid, flush, update]);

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

  const logMeal = useCallback<Ctx["logMeal"]>(
    async (input) => {
      if (!uid) throw new Error("Not signed in");
      if (input.items.length === 0) throw new Error("Meal needs at least one item");
      const payload = {
        ...input,
        id: input.id ?? Crypto.randomUUID(),
        logged_at: input.logged_at ?? new Date().toISOString(),
      };
      const item: PendingMeal = { clientId: payload.id, payload, createdAt: new Date().toISOString(), retryCount: 0 };
      await update((q) => [...q, item]);
      if (isOnline) flush();
      return { id: payload.id, queued: !isOnline };
    },
    [uid, isOnline, update, flush]
  );

  const removePending = useCallback(
    (clientId: string) => update((q) => q.filter((p) => p.clientId !== clientId)),
    [update]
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
