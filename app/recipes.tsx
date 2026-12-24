import { useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ChevronDown, ChevronUp, Clock, Download, Leaf, Trash2, Utensils } from "lucide-react-native";
import IconSpot, { SLOT_TONE } from "@/components/IconSpot";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import Card from "@/components/Card";
import Chip from "@/components/Chip";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import RecipeFit from "@/components/RecipeFit";
import RecipeFlags from "@/components/RecipeFlags";
import Button from "@/components/Button";
import IconButton from "@/components/IconButton";
import { useImportedRecipes } from "@/lib/importedRecipes";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/AuthContext";
import { getLimitsForStage } from "@/lib/ckdLimits";
import { SLOTS, SLOT_LABEL, type MealSlot } from "@/lib/mealTargets";
import { RECIPES } from "@/data/recipes";
import References from "@/components/References";

type Filter = MealSlot | "all" | "extras";

export default function Recipes() {
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const limits = getLimitsForStage(user?.ckd_stage, user?.weight_kg, user?.has_diabetes);
  const [filter, setFilter] = useState<Filter>("all");
  const imported = useImportedRecipes(user?.id);
  const [openId, setOpenId] = useState<string | null>(null);

  const list = RECIPES.filter((r) =>
    filter === "all" ? true : filter === "extras" ? r.slots.length === 0 : r.slots.includes(filter)
  );

  return (
    <Screen
      header={
        <ScreenHeader
          title="Kidney-friendly recipes"
          subtitle="Low-salt Malaysian favourites"
          onBack={() => router.back()}
        />
      }
    >
      <MedicalDisclaimer />

      <View className="flex-row flex-wrap mb-2">
        <Chip label="All" selected={filter === "all"} onPress={() => setFilter("all")} />
        {SLOTS.map((s) => (
          <Chip key={s} label={SLOT_LABEL[s]} selected={filter === s} onPress={() => setFilter(s)} />
        ))}
        <Chip label="Salt swaps" selected={filter === "extras"} onPress={() => setFilter("extras")} />
      </View>

      {list.map((r) => {
        const slot = r.slots[0];
        return (
          <Card
            key={r.id}
            className="mb-3"
            onPress={() => router.push({ pathname: "/recipe/[id]", params: { id: r.id } })}
            accessibilityLabel={`${r.title}. ${r.summary}`}
            accessibilityHint="Opens the recipe"
          >
            <View className="flex-row items-start">
              <IconSpot icon={slot ? Utensils : Leaf} tone={slot ? SLOT_TONE[slot] : "primary"} />
              <View className="flex-1 ml-3">
                <Text className="text-body font-bold text-foreground">{r.title}</Text>
                <Text className="text-caption text-muted-foreground mt-1">{r.summary}</Text>
              </View>
            </View>
            <View className="flex-row flex-wrap items-center mt-3">
              {slot && user?.ckd_stage ? <RecipeFit recipe={r} limits={limits} slot={slot} className="mr-2" /> : null}
              <View className="flex-row items-center mr-3">
                <Clock size={14} color={colors.mutedForeground} />
                <Text className="text-caption text-muted-foreground ml-1">{r.minutes} min</Text>
              </View>
              <Text className="text-caption text-muted-foreground mr-3">Na ~{r.sodium_mg}</Text>
              <Text className="text-caption text-muted-foreground mr-3">K ~{r.potassium_mg}</Text>
              <Text className="text-caption text-muted-foreground">P ~{r.phosphorus_mg} mg</Text>
            </View>
          </Card>
        );
      })}

      <Text className="text-caption text-muted-foreground mt-2 mb-6">
        Nutrients are estimates per serving, added up from USDA FoodData Central ingredient values.
      </Text>

      <Text className="text-title font-bold text-foreground mb-3" accessibilityRole="header">
        My recipes
      </Text>
      <Button variant="outline" icon={Download} onPress={() => router.push("/recipe-import")} className="mb-3">
        Import from a link or photo
      </Button>
      {imported.list.map((r) => {
        const open = openId === r.id;
        const Chevron = open ? ChevronUp : ChevronDown;
        return (
          <Card key={r.id} className="mb-3">
            <Pressable
              onPress={() => setOpenId(open ? null : r.id)}
              accessibilityRole="button"
              accessibilityState={{ expanded: open }}
              className="flex-row items-center active:opacity-70"
            >
              <View className="flex-1">
                <Text className="text-body font-bold text-foreground">{r.title}</Text>
                <Text className="text-caption text-muted-foreground">
                  {r.flags.length ? `${r.flags.length} ingredient${r.flags.length > 1 ? "s" : ""} to watch` : "Nothing flagged"}
                </Text>
              </View>
              <Chevron size={20} color={colors.mutedForeground} />
            </Pressable>
            {open ? (
              <View className="mt-3">
                <RecipeFlags flags={r.flags} />
                <Text className="text-caption font-bold text-muted-foreground mt-3 mb-1">Ingredients</Text>
                {r.ingredients.map((i, n) => <Text key={n} className="text-caption text-foreground">• {i}</Text>)}
                {r.steps.length ? <Text className="text-caption font-bold text-muted-foreground mt-3 mb-1">Steps</Text> : null}
                {r.steps.map((s, n) => <Text key={n} className="text-caption text-foreground mb-1">{n + 1}. {s}</Text>)}
                <View className="flex-row justify-end mt-2">
                  <IconButton
                    icon={Trash2}
                    tone="danger"
                    accessibilityLabel={`Delete ${r.title}`}
                    onPress={() =>
                      Alert.alert("Delete this recipe?", r.title, [
                        { text: "Cancel", style: "cancel" },
                        { text: "Delete", style: "destructive", onPress: () => imported.remove(r.id) },
                      ])
                    }
                  />
                </View>
              </View>
            ) : null}
          </Card>
        );
      })}
      <References keys={["ASEAN FCD 2014", "USDA FDC"]} note="Recipe nutrients are estimates summed from ASEAN (Malaysian-named) ingredient values; USDA only where the ASEAN tables have no entry." />
    </Screen>
  );
}
