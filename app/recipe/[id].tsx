import { useState } from "react";
import { Text, View } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { ChefHat, ChevronLeft } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import IconButton from "@/components/IconButton";
import RecipePhoto from "@/components/RecipePhoto";
import { RECIPE_PHOTOS } from "@/data/recipePhotos";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import Card from "@/components/Card";
import SectionTitle from "@/components/SectionTitle";
import Chip from "@/components/Chip";
import EmptyState from "@/components/EmptyState";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import AllergyNotice from "@/components/AllergyNotice";
import { checkRecipe } from "@/lib/allergies";
import RecipeFit from "@/components/RecipeFit";
import { useAuth } from "@/lib/AuthContext";
import { getLimitsForStage } from "@/lib/ckdLimits";
import { SLOTS, SLOT_LABEL, mealTargets, slotForTime, type MealSlot } from "@/lib/mealTargets";
import { recipeById } from "@/data/recipes";
import References from "@/components/References";

export default function RecipeDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const recipe = recipeById(String(id));
  const limits = getLimitsForStage(user?.ckd_stage, user?.weight_kg, user?.has_diabetes);
  const now = slotForTime();
  const [slot, setSlot] = useState<MealSlot>(
    recipe && recipe.slots.length ? (recipe.slots.includes(now) ? now : recipe.slots[0]) : now
  );

  if (!recipe) {
    return (
      <Screen header={<ScreenHeader title="Recipe" onBack={() => router.back()} />}>
        <EmptyState icon={ChefHat} title="Recipe not found"
          message="It may have been removed."
          action={{ label: "See all recipes", onPress: () => router.replace("/recipes") }}
        />
      </Screen>
    );
  }

  const targets = mealTargets(limits, slot);
  const rows = [
    { label: "Sodium", v: recipe.sodium_mg, t: targets.sodium, unit: "mg" },
    { label: "Potassium", v: recipe.potassium_mg, t: targets.potassium, unit: "mg" },
    { label: "Phosphorus", v: recipe.phosphorus_mg, t: targets.phosphorus, unit: "mg" },
    { label: "Protein", v: recipe.protein_g, t: targets.protein, unit: "g" },
  ];

  return (
    <Screen
      hero={
        <View style={{ height: 288 + insets.top }}>
          <RecipePhoto recipe={recipe} />
          <View className="absolute left-4 bg-card rounded-full" style={{ top: insets.top + 8 }}>
            <IconButton icon={ChevronLeft} accessibilityLabel="Go back" onPress={() => router.back()} />
          </View>
          {RECIPE_PHOTOS[recipe.id] ? (
            <View className="absolute right-2 bottom-2 rounded-sm px-2 py-1" style={{ backgroundColor: "rgba(0,0,0,0.6)" }}>
              <Text className="text-caption" style={{ color: "#FFFFFF" }}>Similar dish. Photo: {RECIPE_PHOTOS[recipe.id].credit}</Text>
            </View>
          ) : null}
        </View>
      }
    >
      <ScreenHeader title={recipe.title} subtitle={`${recipe.minutes} min · ${recipe.servings} serving${recipe.servings > 1 ? "s" : ""}`} />
      <MedicalDisclaimer />
      <AllergyNotice check={checkRecipe(user?.food_allergies, recipe)} />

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
              <Text className="text-caption text-muted-foreground">{r.label}</Text>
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
        <SectionTitle title="Ingredients" />
        {recipe.ingredients.map((i) => (
          <Text key={i} className="text-body text-foreground mb-1">• {i}</Text>
        ))}
      </Card>

      <Card className="mb-4">
        <SectionTitle title="Steps" />
        {recipe.steps.map((s, i) => (
          <View key={i} className="flex-row mb-2">
            <View className="w-6 mr-2">
              <Text className="text-caption font-bold text-primary">{i + 1}</Text>
            </View>
            <Text className="flex-1 text-body text-foreground">{s}</Text>
          </View>
        ))}
      </Card>

      <View className="bg-primary-soft rounded-md p-4">
        <View className="flex-row items-center mb-2">
          <Text className="text-body font-bold text-primary">Why it's kidney-friendly</Text>
        </View>
        {recipe.kidneyTips.map((t) => (
          <Text key={t} className="text-caption text-foreground mb-1">• {t}</Text>
        ))}
      </View>
      <References keys={["ASEAN FCD 2014", "USDA FDC"]} note="Nutrients are estimates summed from ASEAN (Malaysian-named) ingredient values; USDA only where the ASEAN tables have no entry." />
    </Screen>
  );
}
