import StatusBadge from "./StatusBadge";
import type { Recipe } from "@/data/recipes";
import type { NutrientLimits } from "@/lib/ckdLimits";
import type { MealSlot } from "@/lib/mealTargets";
import { recipeScore } from "@/lib/mealPlan";
import { scoreVerdict } from "@/lib/gamification";

/** Meal Kidney Score badge for a recipe in a given slot. */
export default function RecipeFit({
  recipe,
  limits,
  slot,
  className = "",
}: {
  recipe: Recipe;
  limits: NutrientLimits;
  slot: MealSlot;
  className?: string;
}) {
  const score = recipeScore(recipe, limits, slot);
  const v = scoreVerdict(score);
  return <StatusBadge level={v.level} label={`${score} · ${v.label}`} className={className} />;
}
