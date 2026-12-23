import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useFocusEffect } from "expo-router";
import { fetchMeals as fetchMealsRepo, type FetchedMeal } from "./mealsRepo";
import type { Meal } from "@/components/MealCard";
import { useOfflineSync, type PendingMeal } from "./offlineQueue";

function normalize(m: FetchedMeal): Meal {
  return {
    id: m.id,
    method: m.method as Meal["method"],
    risk_level: m.risk_level as Meal["risk_level"],
    notes: m.notes ?? undefined,
    logged_at: m.logged_at,
    photo_url: m.photo_url ?? undefined,
    total_calories: m.total_calories,
    total_potassium: m.total_potassium,
    total_phosphorus: m.total_phosphorus,
    total_sodium: m.total_sodium,
    total_protein: m.total_protein,
    meal_items: m.meal_items.map((i) => ({
      food_name: i.food_name,
      portion_g: i.portion_g,
      calories: i.calories,
      potassium: i.potassium_mg,
      phosphorus: i.phosphorus_mg,
      sodium: i.sodium_mg,
      protein: i.protein_g,
    })),
  };
}

function fromPending(p: PendingMeal): Meal {
  const items = p.payload.items;
  const sum = (k: keyof (typeof items)[number]) => items.reduce((a, i) => a + (Number(i[k]) || 0), 0);
  return {
    id: p.clientId,
    pending: true,
    method: p.payload.method as Meal["method"],
    risk_level: p.payload.risk_level ?? undefined,
    notes: p.payload.notes ?? undefined,
    logged_at: p.payload.logged_at,
    total_calories: sum("calories"),
    total_potassium: sum("potassium_mg"),
    total_phosphorus: sum("phosphorus_mg"),
    total_sodium: sum("sodium_mg"),
    total_protein: sum("protein_g"),
    meal_items: items.map((i) => ({
      food_name: i.food_name,
      portion_g: i.portion_g,
      calories: i.calories,
      potassium: i.potassium_mg,
      phosphorus: i.phosphorus_mg,
      sodium: i.sodium_mg,
      protein: i.protein_g,
    })),
  };
}

export function useMeals() {
  const { pending } = useOfflineSync();
  const [meals, setMeals] = useState<Meal[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchMeals = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchMealsRepo();
      setMeals(data.map(normalize));
    } catch (e: any) {
      setError(e?.message || "Failed to load meals");
    } finally {
      setLoading(false);
    }
  }, []);

  // Refetch whenever the screen regains focus, so totals update after logging.
  useFocusEffect(
    useCallback(() => {
      fetchMeals();
    }, [fetchMeals])
  );

  // A queued meal just synced → reload so it comes back from the server.
  const lastPending = useRef(pending.length);
  useEffect(() => {
    if (pending.length < lastPending.current) fetchMeals();
    lastPending.current = pending.length;
  }, [pending.length, fetchMeals]);

  // Queued meals appear straight away (optimistic), newest first.
  const merged = useMemo(() => {
    const ids = new Set(meals.map((m) => m.id));
    const local = pending.filter((p) => !ids.has(p.clientId)).map(fromPending);
    return [...local, ...meals].sort((a, b) => b.logged_at.localeCompare(a.logged_at));
  }, [meals, pending]);

  return { meals: merged, loading, error, refetch: fetchMeals };
}
