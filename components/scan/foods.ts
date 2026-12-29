import { matchFood, scaleFood, searchFoods, type FoodEntry } from "@/lib/foodDb";
import { normaliseSearch } from "@/lib/parseInput";
import type { Detection } from "@/lib/yolo";
import type { CartItem, FoodResult } from "./cart";

/** Shown to someone with no meal history yet, so the search is never blank. */
export const POPULAR_FOODS = ["Nasi Lemak", "Roti Canai", "Chicken Rice", "Chicken Rendang", "Mee Rebus"];

let nextId = 0;
export const toCartItem = (food: FoodResult, extra: Partial<CartItem> = {}): CartItem => ({
  ...food,
  id: `cart-${++nextId}`,
  quantity: 1,
  base: food,
  ...extra,
});

const toResult = (f: FoodEntry, confidence: number): FoodResult => ({
  name: f.name,
  portion_g: f.portion_g,
  calories: f.calories,
  potassium_mg: f.potassium_mg,
  phosphorus_mg: f.phosphorus_mg,
  sodium_mg: f.sodium_mg,
  protein_g: f.protein_g,
  carbs_g: f.carbs_g,
  fat_g: f.fat_g,
  confidence,
});

export const findFoods = (query: string): FoodResult[] =>
  searchFoods(normaliseSearch(query)).map((m) => toResult(m.food, m.confidence));

/** The dish with exactly this name, at its standard serving. */
export function foodByName(name: string): FoodResult | null {
  const hit = searchFoods(name).find((m) => m.food.name === name);
  return hit ? toResult(hit.food, hit.confidence) : null;
}

/** A detected box as a cart item: exact dish match, portion from the box size. */
export function fromDetection(det: Detection, imageWidth: number, imageHeight: number): CartItem[] {
  const food = matchFood(det.className);
  if (!food) return [];
  const areaFraction = (det.width * det.height) / (imageWidth * imageHeight);
  const portionScale = Math.max(0.5, Math.min(2.0, areaFraction / food.ref_area));
  const scaled = scaleFood(food, Math.round(food.portion_g * portionScale));
  return [
    toCartItem(toResult(scaled, Math.round(det.confidence * 100) / 100), {
      bbox: { x: det.x, y: det.y, w: det.width, h: det.height },
    }),
  ];
}
