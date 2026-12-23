/**
 * Day meal plan the patient can change — stored on the phone (PLAN.md D20).
 *
 * The suggestion picks, for each slot, the recipe with the best meal Kidney
 * Score against that slot's target. The patient can swap any slot.
 */
import { useCallback, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { RECIPES, recipeById, type Recipe } from "@/data/recipes";
import type { NutrientLimits } from "./ckdLimits";
import { SLOTS, mealTargets, type KidneyTotals, type MealSlot } from "./mealTargets";
import { kidneyScore } from "./gamification";
import { pullSetting, pushSetting } from "./cloudSync";

export type MealPlan = Record<MealSlot, string>;

const planKey = (uid: string) => `meal_plan_${uid}`;

export function recipeTotals(r: Recipe): KidneyTotals {
  return { sodium: r.sodium_mg, potassium: r.potassium_mg, phosphorus: r.phosphorus_mg, protein: r.protein_g };
}

export function recipeScore(r: Recipe, limits: NutrientLimits, slot: MealSlot): number {
  return kidneyScore(recipeTotals(r), mealTargets(limits, slot));
}

/** Recipes for a slot, best fit first. */
export function optionsForSlot(slot: MealSlot, limits: NutrientLimits): Recipe[] {
  return RECIPES.filter((r) => r.slots.includes(slot)).sort(
    (a, b) => recipeScore(b, limits, slot) - recipeScore(a, limits, slot)
  );
}

export function suggestPlan(limits: NutrientLimits): MealPlan {
  // Avoid the same recipe for lunch and dinner.
  const used = new Set<string>();
  const plan = {} as MealPlan;
  for (const slot of SLOTS) {
    const opts = optionsForSlot(slot, limits);
    const pick = opts.find((r) => !used.has(r.id)) ?? opts[0];
    plan[slot] = pick.id;
    used.add(pick.id);
  }
  return plan;
}

export function planTotals(plan: MealPlan): KidneyTotals & { calories: number } {
  return SLOTS.reduce(
    (a, s) => {
      const r = recipeById(plan[s]);
      if (!r) return a;
      return {
        calories: a.calories + r.calories,
        sodium: a.sodium + r.sodium_mg,
        potassium: a.potassium + r.potassium_mg,
        phosphorus: a.phosphorus + r.phosphorus_mg,
        protein: a.protein + r.protein_g,
      };
    },
    { calories: 0, sodium: 0, potassium: 0, phosphorus: 0, protein: 0 }
  );
}

export function useMealPlan(userId: string | undefined, limits: NutrientLimits) {
  const [plan, setPlanState] = useState<MealPlan | null>(null);
  const [custom, setCustom] = useState(false);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      AsyncStorage.getItem(planKey(userId))
        .then(async (v) => {
          const isValid = (p: MealPlan | null | undefined): p is MealPlan =>
            !!p && SLOTS.every((s) => recipeById(p[s]));
          const saved = v ? (JSON.parse(v) as MealPlan) : null;
          setPlanState(isValid(saved) ? saved : suggestPlan(limits));
          setCustom(isValid(saved));
          const cloud = await pullSetting<MealPlan | null>(userId, "meal_plan", saved);
          if (isValid(cloud)) {
            setPlanState(cloud);
            setCustom(true);
            AsyncStorage.setItem(planKey(userId), JSON.stringify(cloud)).catch(() => {});
          }
        })
        .catch(() => setPlanState(suggestPlan(limits)));
      // limits is derived per render; stage/weight changes come with a refocus.
    }, [userId])
  );

  const setSlot = useCallback(
    (slot: MealSlot, recipeId: string) => {
      setPlanState((p) => {
        const next = { ...(p ?? suggestPlan(limits)), [slot]: recipeId };
        if (userId) {
          AsyncStorage.setItem(planKey(userId), JSON.stringify(next)).catch(() => {});
          pushSetting(userId, "meal_plan", next);
        }
        return next;
      });
      setCustom(true);
    },
    [userId, limits]
  );

  const reset = useCallback(() => {
    const next = suggestPlan(limits);
    setPlanState(next);
    setCustom(false);
    if (userId) {
      AsyncStorage.removeItem(planKey(userId)).catch(() => {});
      pushSetting(userId, "meal_plan", null);
    }
  }, [userId, limits]);

  return { plan, custom, setSlot, reset };
}
