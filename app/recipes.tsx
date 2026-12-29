import { useEffect, useState } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ChevronDown, ChevronUp, Clock, Download, SearchX, Trash2 } from "lucide-react-native";
import RecipePhoto from "@/components/RecipePhoto";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import Card from "@/components/Card";
import Chip from "@/components/Chip";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import RecipeFit from "@/components/RecipeFit";
import RecipeFlags from "@/components/RecipeFlags";
import Button from "@/components/Button";
import IconButton from "@/components/IconButton";
import AllergyNotice, { AllergyListNote, AllergyTag } from "@/components/AllergyNotice";
import EmptyState from "@/components/EmptyState";
import SearchBar from "@/components/SearchBar";
import { useToast } from "@/components/Toast";
import { checkAllergies, checkRecipe } from "@/lib/allergies";
import { matchesSearch } from "@/lib/textMatch";
import { useImportedRecipes, type ImportedRecipe } from "@/lib/importedRecipes";
import { useTheme } from "@/lib/theme";
import { useDebounced, useThrottled } from "@/lib/timing";
import { useAuth } from "@/lib/AuthContext";
import { getLimitsForStage } from "@/lib/ckdLimits";
import { SLOTS, SLOT_LABEL, type MealSlot } from "@/lib/mealTargets";
import { RECIPES } from "@/data/recipes";
import References from "@/components/References";

type Filter = MealSlot | "all" | "extras" | "mine";
const FILTERS: { value: Filter; label: string }[] = [
  { value: "all", label: "All" },
  ...SLOTS.map((s) => ({ value: s, label: SLOT_LABEL[s] })),
  { value: "extras", label: "Salt swaps" },
  { value: "mine", label: "My recipes" },
];
const filterKey = (uid: string) => `recipe_filter_${uid}`;

export default function Recipes() {
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const limits = getLimitsForStage(user?.ckd_stage, user?.weight_kg, user?.has_diabetes);
  const toast = useToast();
  const allergies = user?.food_allergies;
  const [filter, setFilterState] = useState<Filter>("all");
  const [typed, setQuery] = useState("");
  const query = useDebounced(typed);
  const open = useThrottled((id: string) => router.push({ pathname: "/recipe/[id]", params: { id } }));

  // Open on the filter used last time.
  useEffect(() => {
    if (!user?.id) return;
    AsyncStorage.getItem(filterKey(user.id))
      .then((v) => {
        const saved = FILTERS.find((f) => f.value === v);
        if (saved) setFilterState(saved.value);
      })
      .catch(() => {});
  }, [user?.id]);
  const setFilter = (f: Filter) => {
    setFilterState(f);
    if (user?.id) AsyncStorage.setItem(filterKey(user.id), f).catch(() => {});
  };
  const imported = useImportedRecipes(user?.id);
  const [openId, setOpenId] = useState<string | null>(null);

  const searching = query.trim().length > 0;
  const found = RECIPES.filter((r) => matchesSearch(query, [r.title, r.summary, ...r.ingredients]));
  const list = found.filter((r) =>
    filter === "all" ? true : filter === "mine" ? false : filter === "extras" ? r.slots.length === 0 : r.slots.includes(filter)
  );
  const mine = imported.list.filter((r) => matchesSearch(query, [r.title, ...r.ingredients]));
  const nothingFound = searching && list.length === 0 && mine.length === 0;
  const elsewhere = nothingFound && found.length > 0;

  const removeRecipe = async (r: ImportedRecipe) => {
    setOpenId(null);
    try {
      await imported.remove(r.id);
      toast("Recipe deleted", "info", {
        action: {
          label: "Undo",
          onPress: () => {
            imported.restore(r).catch(() => toast("Couldn't bring the recipe back.", "danger"));
          },
        },
        durationMs: 5000,
      });
    } catch {
      toast("Couldn't delete the recipe. Please try again.", "danger");
    }
  };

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

      <AllergyListNote {...checkAllergies(allergies, [])} />
      <SearchBar value={typed} onChangeText={setQuery} placeholder="Search a dish or ingredient" />

      <View className="flex-row flex-wrap mb-2" accessibilityRole="radiogroup">
        {FILTERS.map((f) => (
          <Chip key={f.value} label={f.label} selected={filter === f.value} onPress={() => setFilter(f.value)} />
        ))}
      </View>

      {nothingFound ? (
        <EmptyState
          icon={SearchX}
          title="No recipes match"
          message={
            elsewhere
              ? `${found.length} recipe${found.length > 1 ? "s" : ""} outside this filter match "${query.trim()}".`
              : `Nothing matches "${query.trim()}". Try one word, such as fish or ayam.`
          }
          action={
            elsewhere
              ? { label: "Search all recipes", onPress: () => setFilter("all") }
              : { label: "Clear search", onPress: () => setQuery("") }
          }
        />
      ) : null}

      {list.map((r) => {
        // Under a meal filter, score the recipe for that meal.
        const slot = r.slots.find((s) => s === filter) ?? r.slots[0];
        const allergy = checkRecipe(allergies, r);
        return (
          <Card
            key={r.id}
            className="mb-3"
            onPress={() => open(r.id)}
            accessibilityLabel={`${r.title}. ${
              allergy.hits.length ? `Allergy warning: ${allergy.hits.flatMap((h) => h.foods).join(", ")}. ` : ""
            }${r.summary}`}
            accessibilityHint="Opens the recipe"
          >
            <View className="flex-row items-start">
              <RecipePhoto recipe={r} size={88} />
              <View className="flex-1 ml-3">
                <Text className="text-body font-bold text-foreground">{r.title}</Text>
                <Text className="text-caption text-muted-foreground mt-1">{r.summary}</Text>
              </View>
            </View>
            <AllergyTag check={allergy} className="mt-3" />
            <View className="flex-row flex-wrap items-center mt-3">
              {slot && user?.ckd_stage ? <RecipeFit recipe={r} limits={limits} slot={slot} className="mr-2" /> : null}
              <View className="flex-row items-center mr-3">
                <Clock size={14} color={colors.mutedForeground} />
                <Text className="text-caption text-muted-foreground ml-1">{r.minutes} min</Text>
              </View>
              <Text className="text-caption text-muted-foreground mr-3">Sodium ~{r.sodium_mg} mg</Text>
              <Text className="text-caption text-muted-foreground mr-3">Potassium ~{r.potassium_mg} mg</Text>
              <Text className="text-caption text-muted-foreground">Phosphorus ~{r.phosphorus_mg} mg</Text>
            </View>
          </Card>
        );
      })}

      {list.length > 0 ? (
        <Text className="text-caption text-muted-foreground mt-2 mb-6">
          Nutrients are estimates per serving. See Sources below.
        </Text>
      ) : null}

      <Text className="text-title font-bold text-foreground mb-3" accessibilityRole="header">
        My recipes
      </Text>
      <Button variant="outline" icon={Download} onPress={() => router.push("/recipe-import")} className="mb-3">
        Import from a link
      </Button>
      {imported.loaded && imported.list.length === 0 ? (
        <Text className="text-body text-muted-foreground mb-4">
          Recipes you import are kept here, with salty, high-potassium and high-phosphorus ingredients pointed out.
        </Text>
      ) : searching && mine.length === 0 && imported.list.length > 0 ? (
        <Text className="text-body text-muted-foreground mb-4">None of your own recipes match this search.</Text>
      ) : null}
      {mine.map((r) => {
        const allergy = checkAllergies(allergies, [r.title, ...r.ingredients, ...r.steps]);
        const isOpen = openId === r.id;
        const Chevron = isOpen ? ChevronUp : ChevronDown;
        return (
          <Card key={r.id} className="mb-3">
            <Pressable
              onPress={() => setOpenId(isOpen ? null : r.id)}
              accessibilityRole="button"
              accessibilityState={{ expanded: isOpen }}
              className="flex-row items-center min-h-touch active:opacity-70"
            >
              <View className="flex-1">
                <Text className="text-body font-bold text-foreground">{r.title}</Text>
                <Text className="text-caption text-muted-foreground">
                  {r.flags.length ? `${r.flags.length} ingredient${r.flags.length > 1 ? "s" : ""} to watch` : "Nothing flagged"}
                </Text>
              </View>
              <Chevron size={20} color={colors.mutedForeground} />
            </Pressable>
            {isOpen ? null : <AllergyTag check={allergy} className="mt-2" />}
            {isOpen ? (
              <View className="mt-3">
                <AllergyNotice check={allergy} />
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
                    onPress={() => removeRecipe(r)}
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
