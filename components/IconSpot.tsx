import { View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { useTheme } from "@/lib/theme";
import type { MealSlot } from "@/lib/mealTargets";

export type Tone = "primary" | "telang" | "mango" | "bandung";

const SOFT: Record<Tone, string> = {
  primary: "bg-primary-soft",
  telang: "bg-telang-soft",
  mango: "bg-mango-soft",
  bandung: "bg-bandung-soft",
};

/** Each meal of the day keeps one colour in recipes and the meal plan. */
export const SLOT_TONE: Record<MealSlot, Tone> = {
  breakfast: "mango",
  lunch: "primary",
  dinner: "telang",
  snack: "bandung",
};

/** Icon on a food-coloured spot. Decoration only: never for a nutrient or a limit. */
export default function IconSpot({ icon: Icon, tone }: { icon: LucideIcon; tone: Tone }) {
  const { colors } = useTheme();
  return (
    <View className={`h-10 w-10 rounded-sm items-center justify-center ${SOFT[tone]}`}>
      <Icon size={20} color={colors[tone]} />
    </View>
  );
}
