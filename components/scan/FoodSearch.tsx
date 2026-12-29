import { useMemo } from "react";
import { Pressable, Text, View } from "react-native";
import { Plus, SearchX } from "lucide-react-native";
import SearchBar from "@/components/SearchBar";
import { approx, approxPortion } from "@/lib/estimate";
import { useTheme } from "@/lib/theme";
import { CLASS_NAMES } from "@/lib/yolo";
import type { FoodResult } from "./cart";
import { findFoods, foodByName, POPULAR_FOODS } from "./foods";

/** Search with one-tap foods the user already knows underneath. */
export default function FoodSearch({
  query,
  onQueryChange,
  frequent,
  onAdd,
  placeholder,
}: {
  query: string;
  onQueryChange: (q: string) => void;
  /** Dishes from the user's own meals, most logged first. */
  frequent: FoodResult[];
  onAdd: (food: FoodResult) => void;
  placeholder: string;
}) {
  const { colors } = useTheme();
  const searching = query.trim().length >= 2;
  const results = useMemo(() => (searching ? findFoods(query) : []), [searching, query]);
  const quick = frequent.length > 0 ? frequent : POPULAR_FOODS.flatMap((n) => foodByName(n) ?? []);

  return (
    <View>
      <SearchBar value={query} onChangeText={onQueryChange} placeholder={placeholder} />
      {!searching ? (
        <>
          <Text className="text-caption font-bold text-muted-foreground mb-2">
            {frequent.length > 0 ? "Foods you log often. Tap to add" : "Popular foods. Tap to add"}
          </Text>
          <View className="flex-row flex-wrap">
            {quick.map((food) => (
              <Pressable
                key={food.name}
                onPress={() => onAdd(food)}
                accessibilityRole="button"
                accessibilityLabel={`Add ${food.name}, ${approxPortion(food.portion_g)}`}
                className="min-h-touch px-4 mr-2 mb-2 rounded-sm bg-muted flex-row items-center justify-center active:opacity-70"
              >
                <Plus size={16} color={colors.primary} />
                <Text className="text-body text-foreground ml-1">{food.name}</Text>
              </Pressable>
            ))}
          </View>
        </>
      ) : results.length === 0 ? (
        <View className="items-center py-6" accessibilityLiveRegion="polite">
          <SearchX size={28} color={colors.mutedForeground} />
          <Text className="text-body font-bold text-foreground mt-2 text-center">No foods found for "{query}"</Text>
          <Text className="text-caption text-muted-foreground mt-1 text-center">
            The app covers {CLASS_NAMES.length} Malaysian dishes for now. Try a dish name, like "nasi" or "mee".
          </Text>
        </View>
      ) : (
        <>
          <Text className="text-caption font-bold text-muted-foreground mb-2">
            {results.length} result{results.length > 1 ? "s" : ""}. Tap to add
          </Text>
          {results.map((food) => (
            <Pressable
              key={food.name}
              onPress={() => onAdd(food)}
              accessibilityRole="button"
              accessibilityLabel={`Add ${food.name}, ${approxPortion(food.portion_g)}, ${approx(food.calories, "kcal")}`}
              className="flex-row items-center bg-muted rounded-sm px-4 py-3 mb-2 active:opacity-70"
            >
              <View className="flex-1">
                <Text className="text-body font-bold text-foreground">{food.name}</Text>
                <Text className="text-caption text-muted-foreground">
                  {approxPortion(food.portion_g)} · {approx(food.calories, "kcal")}
                </Text>
              </View>
              <View className="h-12 px-4 rounded-sm bg-primary flex-row items-center">
                <Plus size={20} color={colors.primaryForeground} />
                <Text className="text-caption font-bold text-primary-foreground ml-1">Add</Text>
              </View>
            </Pressable>
          ))}
        </>
      )}
    </View>
  );
}
