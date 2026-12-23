/**
 * Recipes the patient imported from a web page or a photo (PLAN.md 8.15).
 * Stored on the phone per user. Potassium/phosphorus are usually unknown
 * (recipe sites don't publish them), so the app shows flagged ingredients
 * instead of a Kidney Score and doesn't log them with made-up numbers.
 */
import { useCallback, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { useFocusEffect } from "expo-router";
import { api } from "./api";
import { pullSetting, pushSetting } from "./cloudSync";

export type RecipeFlag = { nutrient: "sodium" | "potassium" | "phosphorus"; ingredient: string; tip: string };

export type ImportedRecipe = {
  id: string;
  title: string;
  url?: string | null;
  servings?: string | null;
  ingredients: string[];
  steps: string[];
  nutrition: Partial<Record<"calories" | "sodium_mg" | "protein_g" | "carbs_g" | "fat_g" | "potassium_mg" | "phosphorus_mg", number | null>>;
  flags: RecipeFlag[];
  importedAt: string;
};

const key = (uid: string) => `imported_recipes_${uid}`;

export async function importFromUrl(url: string): Promise<Omit<ImportedRecipe, "id" | "importedAt">> {
  return api.post("/recipes/import", { url });
}

/** Same flag rules as backend/routers/recipes.py, for photo imports read on the phone. */
const FLAG_RULES: [RecipeFlag["nutrient"], RegExp, string][] = [
  ["sodium", /\bsalt\b|garam|soy sauce|kicap|oyster sauce|fish sauce|stock cube|bouillon|belacan|ikan bilis|anchov|\bmsg\b|seasoning|cheese|bacon|ham\b|sausage/, "Use herbs, lemon or our salt-free blend instead; halve sauces."],
  ["potassium", /potato|tomato|banana|spinach|avocado|coconut water|dried fruit|raisin|dates|lentil|kidney bean|chickpea|pumpkin|mushroom|orange juice|durian/, "Use less, or boil and drain the vegetables first."],
  ["phosphorus", /cheese|milk|yogh?urt|nuts?\b|peanut|almond|cola|baking powder|processed|sausage|nugget|chocolate|cocoa|whole ?grain|bran/, "Swap for lower-phosphorus choices (e.g. rice milk, white bread, fresh meat)."],
];

export function flagIngredients(ingredients: string[]): RecipeFlag[] {
  const out: RecipeFlag[] = [];
  for (const ing of ingredients) {
    const low = ing.toLowerCase();
    for (const [nutrient, re, tip] of FLAG_RULES) if (re.test(low)) out.push({ nutrient, ingredient: ing, tip });
  }
  return out;
}

export function useImportedRecipes(userId: string | undefined) {
  const [list, setList] = useState<ImportedRecipe[]>([]);

  useFocusEffect(
    useCallback(() => {
      if (!userId) return;
      AsyncStorage.getItem(key(userId))
        .then(async (v) => {
          const local: ImportedRecipe[] = v ? JSON.parse(v) : [];
          setList(local);
          const cloud = await pullSetting<ImportedRecipe[]>(userId, "imported_recipes", local);
          if (Array.isArray(cloud)) {
            setList(cloud);
            AsyncStorage.setItem(key(userId), JSON.stringify(cloud)).catch(() => {});
          }
        })
        .catch(() => {});
    }, [userId])
  );

  const save = useCallback(
    async (next: ImportedRecipe[]) => {
      setList(next);
      if (userId) {
        await AsyncStorage.setItem(key(userId), JSON.stringify(next));
        pushSetting(userId, "imported_recipes", next);
      }
    },
    [userId]
  );

  const add = useCallback(
    (r: Omit<ImportedRecipe, "id" | "importedAt">) =>
      save([{ ...r, id: `imp-${Date.now()}`, importedAt: new Date().toISOString() }, ...list]),
    [list, save]
  );
  const remove = useCallback((id: string) => save(list.filter((r) => r.id !== id)), [list, save]);

  return { list, add, remove };
}
