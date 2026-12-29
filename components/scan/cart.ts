/**
 * The meal being logged, before it is saved. Pure, with type-only imports, so
 * tests/ can run it in plain Node.
 */
import type { NumberRule } from "@/lib/parseInput";
import type { KidneyTotals } from "@/lib/mealTargets";

export type FoodResult = {
  name: string;
  portion_g: number;
  calories: number;
  potassium_mg: number;
  phosphorus_mg: number;
  sodium_mg: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
  confidence: number;
};

export type BBox = { x: number; y: number; w: number; h: number };

export type CartItem = FoodResult & {
  id: string;
  quantity: number;
  bbox?: BBox;
  /** Picked from search, so there is no detection confidence. */
  added?: boolean;
  /** The food as it was added. Portions scale from this, so rounding never builds up. */
  base: FoodResult;
  /** What is in the portion box while it is being typed or is not valid. */
  portionText?: string;
};

export const MIN_PORTION_G = 10;
export const MAX_PORTION_G = 2000;
export const MAX_SERVINGS = 20;

export const PORTION_RULE: NumberRule = {
  label: "Portion",
  min: MIN_PORTION_G,
  max: MAX_PORTION_G,
  unit: "g",
  units: { gm: 1, gms: 1, gram: 1, grams: 1, kg: 1000 },
  integer: true,
  example: "250",
};

const clamp = (n: number, min: number, max: number) => Math.min(max, Math.max(min, n));

/** Set the portion and scale every nutrient with it. */
export function withPortion(item: CartItem, grams: number): CartItem {
  const { base } = item;
  const portion_g = clamp(grams, MIN_PORTION_G, MAX_PORTION_G);
  const ratio = base.portion_g > 0 ? portion_g / base.portion_g : 1;
  const whole = (n: number) => Math.round(n * ratio);
  const oneDp = (n: number) => Math.round(n * ratio * 10) / 10;
  return {
    ...item,
    portionText: undefined,
    portion_g,
    calories: whole(base.calories),
    potassium_mg: whole(base.potassium_mg),
    phosphorus_mg: whole(base.phosphorus_mg),
    sodium_mg: whole(base.sodium_mg),
    protein_g: oneDp(base.protein_g),
    carbs_g: oneDp(base.carbs_g),
    fat_g: oneDp(base.fat_g),
  };
}

export const withQuantity = (item: CartItem, quantity: number): CartItem => ({
  ...item,
  quantity: clamp(quantity, 1, MAX_SERVINGS),
});

export const cartCalories = (cart: CartItem[]) => cart.reduce((a, c) => a + c.calories * c.quantity, 0);

/** Totals before cooking swaps. */
export function cartTotals(cart: CartItem[]): KidneyTotals {
  const sum = (k: "sodium_mg" | "potassium_mg" | "phosphorus_mg" | "protein_g") =>
    cart.reduce((a, c) => a + c[k] * c.quantity, 0);
  return {
    sodium: sum("sodium_mg"),
    potassium: sum("potassium_mg"),
    phosphorus: sum("phosphorus_mg"),
    protein: sum("protein_g"),
  };
}

/** The rows that are saved: servings multiplied in, cooking swaps applied. */
export function toLogItems(cart: CartItem[], factors: { sodium: number; potassium: number }) {
  return cart.map((c) => ({
    food_name: c.quantity > 1 ? `${c.name} ×${c.quantity}` : c.name,
    portion_g: c.portion_g * c.quantity,
    calories: c.calories * c.quantity,
    potassium_mg: Math.round(c.potassium_mg * c.quantity * factors.potassium),
    phosphorus_mg: c.phosphorus_mg * c.quantity,
    sodium_mg: Math.round(c.sodium_mg * c.quantity * factors.sodium),
    protein_g: c.protein_g * c.quantity,
    carbs_g: c.carbs_g * c.quantity,
    fat_g: c.fat_g * c.quantity,
    confidence: c.confidence,
  }));
}

/** Food names the user logs most, newest first when tied. Expects meals newest first. */
export function frequentFoodNames(meals: { meal_items?: { food_name: string }[] }[], limit = 6): string[] {
  const counts = new Map<string, number>();
  for (const meal of meals) {
    for (const item of meal.meal_items ?? []) {
      const name = item.food_name.replace(/ ×\d+$/, "");
      counts.set(name, (counts.get(name) ?? 0) + 1);
    }
  }
  return [...counts].sort((a, b) => b[1] - a[1]).slice(0, limit).map(([name]) => name);
}
