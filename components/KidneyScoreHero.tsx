import React from "react";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AlertOctagon, AlertTriangle } from "lucide-react-native";
import { useTheme } from "@/lib/theme";
import AmbientLight from "./AmbientLight";
import Plate, { levelForRatio } from "./Plate";
import Skeleton from "./Skeleton";
import type { NutrientGridItem } from "./NutrientGrid";

/** A clear pane on the green: lighter than what is behind it, with a lit edge. */
export const HERO_GLASS = {
  backgroundColor: "rgba(255,255,255,0.12)",
  borderWidth: 1,
  borderColor: "rgba(255,255,255,0.22)",
} as const;

/**
 * Home hero, edge to edge under the status bar: today's Kidney Score on a plate whose rim shows each nutrient
 * against its limit. Each corner names the quarter of the rim next to it.
 */
export default function KidneyScoreHero({
  score,
  title,
  message,
  detail,
  items,
  isUnknown,
  loading = false,
  top,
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
  /** First load: keep the shape, show no numbers. */
  loading?: boolean;
  /** Greeting and shortcuts above the score. */
  top?: React.ReactNode;
}) {
  const { colors, textScale } = useTheme();
  const insets = useSafeAreaInsets();
  const ratios = items.map((i) => (i.limit > 0 ? i.current / i.limit : 0));

  const corner = (i: number) => {
    const level = levelForRatio(ratios[i], isUnknown);
    const Icon = level === "danger" ? AlertOctagon : level === "caution" ? AlertTriangle : null;
    return (
      <View className="rounded-sm px-3 py-2" style={[HERO_GLASS, { minWidth: 112 }]}>
        <Text className="text-caption text-hero-foreground">{items[i].label}</Text>
        <View className="flex-row items-center">
          {Icon ? <Icon size={16} color={colors.heroForeground} style={{ marginRight: 4 }} /> : null}
          <Text className="text-body font-bold text-hero-foreground">
            {isUnknown || loading ? "–" : `${Math.round(ratios[i] * 100)}%`}
          </Text>
        </View>
      </View>
    );
  };

  const plate = (
    <Plate size={208} ratios={loading ? [0, 0, 0, 0] : ratios} isUnknown={isUnknown || loading}>
      <Text className="font-bold text-primary text-score">{loading || score == null ? "–" : score}</Text>
      <Text className="text-caption text-muted-foreground">Kidney Score</Text>
    </Plate>
  );
  // The panes tuck in beside the round plate. Larger text needs the full row.
  const tuck = textScale > 1 ? 8 : -36;

  return (
    <View className="bg-hero overflow-hidden" style={{ borderBottomLeftRadius: 32, borderBottomRightRadius: 32 }}>
      <AmbientLight on="hero" />
      <View className="w-full max-w-[592px] self-center px-[16px] pb-6" style={{ paddingTop: insets.top + 16 }}>
        {top}
        <View
          accessible
          accessibilityLabel={
            loading
              ? "Loading today's meals"
              : `${title}. ${message}. ${detail ? `${detail}. ` : ""}${
                  score == null ? "No Kidney Score yet." : `Kidney Score ${score} out of 100.`
                } ${isUnknown ? "" : items.map((it, i) => `${it.label} ${Math.round(ratios[i] * 100)} percent of limit`).join(", ")}`
          }
        >
          {/* The answer comes first, the plate shows why. */}
          <Text className="text-display font-bold text-hero-foreground">{loading ? "Checking your day" : title}</Text>
          <Text className="text-body text-hero-foreground mt-1 mb-6">{loading ? "Adding up today's meals" : message}</Text>

          <View className="flex-row justify-between">
            {corner(3)}
            {corner(0)}
          </View>
          <View className="items-center" style={{ marginVertical: tuck, zIndex: -1 }} pointerEvents="none">
            {loading ? <Skeleton label="Loading today's score">{plate}</Skeleton> : plate}
          </View>
          <View className="flex-row justify-between items-end">
            {corner(2)}
            {corner(1)}
          </View>
          {detail ? <Text className="text-body font-bold text-hero-foreground mt-6">{detail}</Text> : null}
        </View>
      </View>
    </View>
  );
}
