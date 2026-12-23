import { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChefHat, Leaf, ListOrdered } from "lucide-react-native";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import Card from "@/components/Card";
import SectionTitle from "@/components/SectionTitle";
import Chip from "@/components/Chip";
import EmptyState from "@/components/EmptyState";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import RecipeFit from "@/components/RecipeFit";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/AuthContext";
import { getLimitsForStage } from "@/lib/ckdLimits";
import { SLOTS, SLOT_LABEL, mealTargets, slotForTime, type MealSlot } from "@/lib/mealTargets";
import { recipeById } from "@/data/recipes";
import References from "@/components/References";

export default function RecipeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const recipe = recipeById(String(id));
  const limits = getLimitsForStage(user?.ckd_stage, user?.weight_kg);
  const now = slotForTime();
  const [slot, setSlot] = useState<MealSlot>(
    recipe && recipe.slots.length ? (recipe.slots.includes(now) ? now : recipe.slots[0]) : now
  );

  if (!recipe) {
    return (
      <Screen header={<ScreenHeader title="Recipe" onBack={() => router.back()} />}>
        <EmptyState icon={ChefHat} title="Recipe not found" />
      </Screen>
    );
  }

  const targets = mealTargets(limits, slot);
  const rows = [
    { label: "Sodium", v: recipe.sodium_mg, t: targets.sodium, unit: "mg", cls: "text-sodium" },
    { label: "Potassium", v: recipe.potassium_mg, t: targets.potassium, unit: "mg", cls: "text-potassium" },
    { label: "Phosphorus", v: recipe.phosphorus_mg, t: targets.phosphorus, unit: "mg", cls: "text-phosphorus" },
    { label: "Protein", v: recipe.protein_g, t: targets.protein, unit: "g", cls: "text-protein" },
  ];

  return (
    <Screen
      header={<ScreenHeader title={recipe.title} subtitle={`${recipe.minutes} min · ${recipe.servings} serving${recipe.servings > 1 ? "s" : ""}`} onBack={() => router.back()} />}
    >
      <MedicalDisclaimer />

      <Text className="text-body text-foreground mb-4">{recipe.summary}</Text>

      <Card className="mb-4">
        <SectionTitle
          title="Per serving (estimate)"
          action={user?.ckd_stage && recipe.slots.length ? <RecipeFit recipe={recipe} limits={limits} slot={slot} /> : undefined}
        />
        {recipe.slots.length > 1 ? (
          <View className="flex-row flex-wrap mb-2">
            {SLOTS.filter((s) => recipe.slots.includes(s)).map((s) => (
              <Chip key={s} label={SLOT_LABEL[s]} selected={slot === s} onPress={() => setSlot(s)} />
            ))}
          </View>
        ) : null}
        <Text className="text-display font-bold text-foreground">
          ~{recipe.calories}
          <Text className="text-body font-normal text-muted-foreground"> kcal</Text>
        </Text>
        <View className="flex-row flex-wrap mt-2">
          {rows.map((r) => (
            <View key={r.label} className="w-1/2 py-2">
              <Text className={`text-caption font-bold ${r.cls}`}>{r.label}</Text>
              <Text className="text-body font-bold text-foreground">
                ~{r.v} {r.unit}
              </Text>
              {user?.ckd_stage && recipe.slots.length ? (
                <Text className={`text-caption ${r.v > r.t ? "text-danger font-bold" : "text-muted-foreground"}`}>
                  {r.v > r.t ? "Over" : "Within"} {SLOT_LABEL[slot].toLowerCase()} target ({r.t} {r.unit})
                </Text>
              ) : null}
            </View>
          ))}
        </View>
      </Card>

      <Card className="mb-4">
        <SectionTitle icon={ChefHat} title="Ingredients" />
        {recipe.ingredients.map((i) => (
          <Text key={i} className="text-body text-foreground mb-1">• {i}</Text>
        ))}
      </Card>

      <Card className="mb-4">
        <SectionTitle icon={ListOrdered} title="Steps" />
        {recipe.steps.map((s, i) => (
          <View key={i} className="flex-row mb-2">
            <View className="h-7 w-7 rounded-full bg-primary-soft items-center justify-center mr-3">
              <Text className="text-caption font-bold text-primary">{i + 1}</Text>
            </View>
            <Text className="flex-1 text-body text-foreground">{s}</Text>
          </View>
        ))}
      </Card>

      <View className="bg-protein-soft rounded-md p-4">
        <View className="flex-row items-center mb-2">
          <Leaf size={18} color={colors.protein} />
          <Text className="text-body font-bold text-protein ml-2">Why it's kidney-friendly</Text>
        </View>
        {recipe.kidneyTips.map((t) => (
          <Text key={t} className="text-caption text-foreground mb-1">• {t}</Text>
        ))}
      </View>
      <References keys={["ASEAN FCD 2014", "USDA FDC"]} note="Nutrients are estimates summed from ASEAN (Malaysian-named) ingredient values; USDA only where the ASEAN tables have no entry." />
    </Screen>
  );
}
