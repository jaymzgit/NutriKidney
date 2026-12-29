import { Text, View } from "react-native";
import { AlertOctagon, AlertTriangle } from "lucide-react-native";
import { useTheme } from "@/lib/theme";
import Plate, { levelForRatio } from "./Plate";
import type { NutrientGridItem } from "./NutrientGrid";

/**
 * Home hero: today's Kidney Score on a plate whose rim shows each nutrient
 * against its limit. Each corner names the quarter of the rim next to it.
 */
export default function KidneyScoreHero({
  score,
  title,
  message,
  detail,
  items,
  isUnknown,
}: {
  /** null = nothing logged yet today. */
  score: number | null;
  title: string;
  message: string;
  /** What to watch next, e.g. the nutrient nearest its limit. */
  detail?: string;
  /** Clockwise from the top right. */
  items: [NutrientGridItem, NutrientGridItem, NutrientGridItem, NutrientGridItem];
  isUnknown: boolean;
}) {
  const { colors, textScale } = useTheme();
  const ratios = items.map((i) => (i.limit > 0 ? i.current / i.limit : 0));

  const corner = (i: number, right: boolean) => {
    const level = levelForRatio(ratios[i], isUnknown);
    const Icon = level === "danger" ? AlertOctagon : level === "caution" ? AlertTriangle : null;
    return (
      <View className={right ? "items-end" : "items-start"}>
        <Text className="text-caption text-hero-foreground">{items[i].label}</Text>
        <View className="flex-row items-center">
          {Icon ? <Icon size={16} color={colors.heroForeground} style={{ marginRight: 4 }} /> : null}
          <Text className="text-body font-bold text-hero-foreground">
            {isUnknown ? "–" : `${Math.round(ratios[i] * 100)}%`}
          </Text>
        </View>
      </View>
    );
  };

  // The corners tuck in beside the round plate; larger text needs the full row.
  const tuck = textScale > 1 ? 0 : -28;

  return (
    <View
      className="bg-hero rounded-lg p-4 mb-4"
      accessible
      accessibilityLabel={`${title}. ${message}. ${detail ? `${detail}. ` : ""}${
        score == null ? "No Kidney Score yet." : `Kidney Score ${score} out of 100.`
      } ${isUnknown ? "" : items.map((it, i) => `${it.label} ${Math.round(ratios[i] * 100)} percent of limit`).join(", ")}`}
    >
      {/* The answer comes first, the plate shows why. */}
      <Text className="text-title font-bold text-hero-foreground text-center">{title}</Text>
      <Text className="text-body text-hero-foreground text-center mt-1 mb-4">{message}</Text>

      <View className="flex-row justify-between">
        {corner(3, false)}
        {corner(0, true)}
      </View>
      <View className="items-center" style={{ marginVertical: tuck }} pointerEvents="none">
        <Plate size={208} ratios={ratios} isUnknown={isUnknown}>
          <Text className="font-bold text-foreground" style={{ fontSize: 48, lineHeight: 54, letterSpacing: -1 }}>
            {score == null ? "–" : score}
          </Text>
          <Text className="text-caption text-muted-foreground">Kidney Score</Text>
        </Plate>
      </View>
      <View className="flex-row justify-between items-end">
        {corner(2, false)}
        {corner(1, true)}
      </View>
      {detail ? <Text className="text-body font-bold text-hero-foreground text-center mt-4">{detail}</Text> : null}
    </View>
  );
}
