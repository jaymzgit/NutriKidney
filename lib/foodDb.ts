/**
 * Local food database.
 * Used for on-device food detection cross-referencing and manual search.
 * Works fully offline — no backend needed.
 */

import FOOD_DB from "@/backend/data/food_db.json";

export type FoodEntry = {
  name: string;
  class_label: string;
  aliases: string[];
  portion_g: number;
  /** Share of the photo (0–1) that one standard serving usually covers. */
  ref_area: number;
  calories: number;
  potassium_mg: number;
  phosphorus_mg: number;
  sodium_mg: number;
  protein_g: number;
  carbs_g: number;
  fat_g: number;
};

const db = FOOD_DB as FoodEntry[];

const labelKey = (s: string) => s.toLowerCase().replace(/[_-]/g, " ").trim();

/**
 * The dish for a detector class name, or null. Exact only: a scanned dish must
 * never take the nutrients of another dish with a similar name.
 */
export function matchFood(className: string): FoodEntry | null {
  const key = labelKey(className);
  return db.find((f) => labelKey(f.class_label) === key) ?? null;
}

/** Scale nutrient values from a food's base portion to a target portion. */
export function scaleFood(food: FoodEntry, targetPortion: number): FoodEntry {
  const ratio = food.portion_g > 0 ? targetPortion / food.portion_g : 1;
  return {
    ...food,
    portion_g: targetPortion,
    calories: Math.round(food.calories * ratio * 10) / 10,
    potassium_mg: Math.round(food.potassium_mg * ratio * 10) / 10,
    phosphorus_mg: Math.round(food.phosphorus_mg * ratio * 10) / 10,
    sodium_mg: Math.round(food.sodium_mg * ratio * 10) / 10,
    protein_g: Math.round(food.protein_g * ratio * 10) / 10,
    carbs_g: Math.round(food.carbs_g * ratio * 10) / 10,
    fat_g: Math.round(food.fat_g * ratio * 10) / 10,
  };
}

/**
 * Substring search the food database (manual search mode).
 * Splits query into words; each word must appear inside some
 * name/alias/class_label token. No Levenshtein noise.
 */
export function searchFoods(
  query: string,
  limit = 10
): Array<{ food: FoodEntry; confidence: number }> {
  const q = query.toLowerCase().trim();
  if (q.length < 2) return [];

  const queryWords = q.split(/\s+/).filter(Boolean);

  const results: Array<{ food: FoodEntry; confidence: number }> = [];

  for (const food of db) {
    const haystacks: string[] = [
      food.name.toLowerCase(),
      food.class_label.toLowerCase().replace(/[_-]/g, " "),
      ...(food.aliases ?? []).map((a) => a.toLowerCase()),
    ];

    // Every query word must appear in at least one haystack token.
    const allMatch = queryWords.every((w) =>
      haystacks.some((h) => h.includes(w))
    );
    if (!allMatch) continue;

    // Confidence: best match quality — exact token > startsWith > substring.
    let score = 0.5;
    for (const h of haystacks) {
      if (h === q) {
        score = 1.0;
        break;
      }
      if (h.startsWith(q)) score = Math.max(score, 0.85);
      else if (h.includes(q)) score = Math.max(score, 0.7);
    }

    results.push({ food, confidence: Math.round(score * 100) / 100 });
  }

  results.sort((a, b) => b.confidence - a.confidence);
  return results.slice(0, limit);
}
