import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";
import { useFocusEffect } from "expo-router";
import { useAuth } from "./AuthContext";
import { getMealsState, loadMeals, mealFromPayload, removeMeal, setMealsUser, subscribeMeals } from "./mealsStore";
import { useOfflineSync } from "./offlineQueue";

const refetch = () => loadMeals(true);

/**
 * The user's meals, newest first, including ones still waiting to sync.
 * `loading` is true only when there is nothing to show yet, so use it for the
 * skeleton. `refreshing` means the list on screen is being updated.
 */
export function useMeals() {
  const uid = useAuth().user?.id ?? null;
  const { pending } = useOfflineSync();
  const state = useSyncExternalStore(subscribeMeals, getMealsState, getMealsState);

  useEffect(() => setMealsUser(uid), [uid]);

  // Totals update after logging: refetch on focus when the list is stale.
  useFocusEffect(
    useCallback(() => {
      setMealsUser(uid);
      loadMeals();
    }, [uid])
  );

  const mine = state.uid === uid;
  const meals = useMemo(() => {
    const synced = mine ? state.meals : [];
    const ids = new Set(synced.map((m) => m.id));
    const local = pending
      .filter((p) => !ids.has(p.clientId))
      .map((p) => ({ ...mealFromPayload(p.payload), pending: true }));
    return [...local, ...synced].sort((a, b) => b.logged_at.localeCompare(a.logged_at));
  }, [mine, state.meals, pending]);

  const hasData = mine && state.hasData;
  return {
    meals,
    loading: !!uid && !hasData && !state.error,
    refreshing: hasData && state.loading,
    /** Set when the last refresh failed. `meals` may still hold the saved list. */
    error: state.error,
    hasData,
    refetch,
    removeMeal,
  };
}
