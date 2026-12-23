import { Text, View } from "react-native";
import { Camera, Search } from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import { approx, approxPortion } from "@/lib/estimate";
import StatusBadge, { toStatus } from "./StatusBadge";
import { MealPlate } from "./Plate";

type MealItem = {
  food_name: string;
  portion_g?: number;
  calories?: number;
  potassium?: number;
  phosphorus?: number;
  sodium?: number;
  protein?: number;
};

export type Meal = {
  id: string;
  logged_at: string;
  method?: "scan" | "text" | "manual";
  risk_level?: "safe" | "caution" | "danger";
  total_calories?: number;
  total_potassium?: number;
  total_phosphorus?: number;
  total_sodium?: number;
  total_protein?: number;
  meal_items?: MealItem[];
  notes?: string;
  photo_url?: string;
  /** Saved on the phone, not yet synced (offline queue). */
  pending?: boolean;
};

export const METHOD_META: Record<string, { icon: LucideIcon; label: string }> = {
  scan: { icon: Camera, label: "Photo scan" },
  text: { icon: Search, label: "Typed" },
  manual: { icon: Search, label: "Searched" },
};

export function formatMealTime(iso: string) {
  return new Date(iso).toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  });
}

export default function MealCard({ meal }: { meal: Meal }) {
  const method = METHOD_META[meal.method || ""] || METHOD_META.manual;

  const totalCal =
    meal.meal_items?.reduce((acc, it) => acc + Number(it.calories || 0), 0) ||
    meal.total_calories ||
    0;

  const itemsText =
    meal.meal_items
      ?.map((i) => `${i.food_name} (${approxPortion(i.portion_g || 0)})`)
      .join(", ") || "No items recorded";

  return (
    <View className="flex-row items-center py-3">
      <MealPlate photo={meal.photo_url} level={toStatus(meal.risk_level)} />
      <View className="flex-1 ml-3">
        <Text className="text-body font-bold text-foreground">{itemsText}</Text>
        <Text className="text-caption text-muted-foreground">
          {formatMealTime(meal.logged_at)} · {approx(totalCal, "kcal")} · {method.label}
        </Text>
        {meal.pending ? (
          <Text className="text-caption font-bold text-caution">Waiting to sync</Text>
        ) : null}
        {meal.risk_level ? <StatusBadge level={meal.risk_level} className="mt-1" /> : null}
      </View>
    </View>
  );
}
