/**
 * Per-meal targets — split each daily limit across 3 meals + 1 snack.
 *
 * Split (PLAN.md D21): 30 % breakfast, 30 % lunch, 30 % dinner, 10 % snack.
 * Matches the KidneyPal Stage 3 worked example (~550–600 mg sodium per meal
 * plus ~200 mg for snacks on a 2,000 mg/day limit).
 */
import type { NutrientLimits } from "./ckdLimits";

export type MealSlot = "breakfast" | "lunch" | "dinner" | "snack";
export type KidneyNutrient = "potassium" | "phosphorus" | "sodium" | "protein";
export type KidneyTotals = Record<KidneyNutrient, number>;

export const KIDNEY_NUTRIENTS: { key: KidneyNutrient; label: string; unit: string }[] = [
  { key: "sodium", label: "Sodium", unit: "mg" },
  { key: "potassium", label: "Potassium", unit: "mg" },
  { key: "phosphorus", label: "Phosphorus", unit: "mg" },
  { key: "protein", label: "Protein", unit: "g" },
];

export const SLOT_SHARE: Record<MealSlot, number> = {
  breakfast: 0.3,
  lunch: 0.3,
  dinner: 0.3,
  snack: 0.1,
};

export const SLOT_LABEL: Record<MealSlot, string> = {
  breakfast: "Breakfast",
  lunch: "Lunch",
  dinner: "Dinner",
  snack: "Snack",
};

export const SLOTS: MealSlot[] = ["breakfast", "lunch", "dinner", "snack"];

/** Default slot from the clock; the user can always change it. */
export function slotForTime(d: Date = new Date()): MealSlot {
  const h = d.getHours();
  if (h >= 5 && h < 11) return "breakfast";
  if (h >= 11 && h < 15) return "lunch";
  if (h >= 17 && h < 22) return "dinner";
  return "snack";
}

export function mealTargets(limits: NutrientLimits, slot: MealSlot): KidneyTotals {
  const share = SLOT_SHARE[slot];
  return {
    sodium: Math.round(limits.sodium * share),
    potassium: Math.round(limits.potassium * share),
    phosphorus: Math.round(limits.phosphorus * share),
    protein: Math.round(limits.protein * share),
  };
}

const NUTRIENT_TIP: Record<KidneyNutrient, string> = {
  sodium:
    "Skip extra sambal, kicap, soy sauce and gravy. Season with lemon, lime, ginger, garlic or herbs instead.",
  potassium:
    "Choose lower-potassium sides like cabbage, cucumber or white rice, and boil vegetables then throw the water away.",
  phosphorus:
    "Go easy on processed meats, cola and dairy. Fresh chicken or fish beats nuggets, sausages and fish balls.",
  protein:
    "Keep meat or fish to about a palm-sized piece and fill the rest of the plate with rice, noodles or vegetables.",
};

/**
 * Plain-language advice for this meal and the rest of the day.
 * @param meal       this meal's totals
 * @param targets    this slot's targets
 * @param remaining  daily limit left after this meal (can be negative)
 */
export function mealAdvice(
  meal: KidneyTotals,
  targets: KidneyTotals,
  remaining: KidneyTotals,
  limits: NutrientLimits
): string[] {
  const tips: string[] = [];
  const over = KIDNEY_NUTRIENTS.filter((n) => targets[n.key] > 0 && meal[n.key] > targets[n.key]);

  if (over.length === 0) {
    tips.push("Great choice — this meal fits your target for every kidney nutrient.");
  } else {
    const names = over.map((n) => n.label.toLowerCase()).join(" and ");
    tips.push(`This meal is high in ${names} for one meal. Next time: ${NUTRIENT_TIP[over[0].key]}`);
  }

  const tight = KIDNEY_NUTRIENTS.filter((n) => remaining[n.key] < limits[n.key] * 0.2);
  for (const n of tight.slice(0, 2)) {
    tips.push(
      remaining[n.key] <= 0
        ? `You're over today's ${n.label.toLowerCase()} limit — keep the rest of today's food low in ${n.label.toLowerCase()}.`
        : `Only about ${Math.round(remaining[n.key])} ${n.unit} ${n.label.toLowerCase()} left for today — keep your next meal light on it.`
    );
  }
  return tips;
}
