import React from "react";
import { Text, View, useWindowDimensions } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { AlertOctagon, AlertTriangle } from "lucide-react-native";
import { useTheme } from "@/lib/theme";
import AmbientLight from "./AmbientLight";
import Plate, { levelForRatio } from "./Plate";
import Skeleton from "./Skeleton";
import { approx, approxNumber } from "@/lib/estimate";
import type { KidneyNutrient } from "@/lib/mealTargets";

export type HeroNutrient = { key: KidneyNutrient; label: string; current: number; limit: number; unit: string };

const STATUS_TEXT = { safe: "Within limit", caution: "Close to limit", danger: "Over limit", unknown: "No limit set" };

/** A clear pane on the green: lighter than what is behind it, with a lit edge. */
export const HERO_GLASS = {
  backgroundColor: "rgba(255,255,255,0.12)",
  borderWidth: 1,
  borderColor: "rgba(255,255,255,0.22)",
} as const;

/** Status on the green panel. Each stays 3:1 or better there; a close or passed limit also gets an icon. */
const BAR = { safe: "#FFFFFF", caution: "#FFD27A", danger: "#FFB4A8", unknown: "#FFFFFF" };

/**
 * Home hero, edge to edge under the status bar. The answer comes first, then today's Kidney Score on a plate
 * beside the four nutrients that make it up. This is the only place on Home that shows them.
 */
export default function KidneyScoreHero({
  score,
  title,
  message,
  items,
  calories,
  isUnknown,
  loading = false,
  top,
}: {
  /** null = nothing logged yet today. */
  score: number | null;
  title: string;
  /** Left out when the title says it all. */
  message?: string;
  items: HeroNutrient[];
  /** e.g. "~850 / 1800 kcal". */
  calories?: string;
  isUnknown: boolean;
  /** First load: keep the shape, show no numbers. */
  loading?: boolean;
  /** Greeting and shortcuts above the score. */
  top?: React.ReactNode;
}) {
  const { colors, textScale } = useTheme();
  const insets = useSafeAreaInsets();
  // A narrow phone or larger text needs the full row for the nutrients.
  const stacked = useWindowDimensions().width < 352 || textScale > 1;
  const blank = loading || isUnknown;
  const over = items.some((i) => i.limit > 0 && i.current > i.limit);

  const plate = (
    <Plate size={112} ratio={loading || score == null ? 0 : score / 100} color={over ? colors.danger : colors.primary}>
      <Text className={`font-bold text-score ${over ? "text-danger" : "text-primary"}`}>{loading || score == null ? "–" : score}</Text>
      <Text className="text-caption text-muted-foreground -mt-1">Score</Text>
    </Plate>
  );

  return (
    <View className="bg-hero overflow-hidden" style={{ borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }}>
      <AmbientLight on="hero" />
      <View className="w-full max-w-[592px] self-center px-[16px] pb-5" style={{ paddingTop: insets.top + 8 }}>
        {top}
        <View className="mb-3">
          <Text className="text-title font-bold text-hero-foreground">{loading ? "Checking your day" : title}</Text>
          {loading || message ? (
            <Text className="text-body text-hero-foreground">{loading ? "Adding up today's meals" : message}</Text>
          ) : null}
        </View>

        <View className={stacked ? "items-center" : "flex-row items-center"}>
          <View accessible accessibilityLabel={score == null ? "No Kidney Score yet" : `Kidney Score ${score} out of 100`}>
            {loading ? <Skeleton label="Loading today's score">{plate}</Skeleton> : plate}
          </View>
          <View className={stacked ? "self-stretch mt-3" : "flex-1 ml-4"}>
            {items.map((item, i) => {
              const ratio = item.limit > 0 ? item.current / item.limit : 0;
              const level = levelForRatio(ratio, blank);
              const Icon = level === "danger" ? AlertOctagon : level === "caution" ? AlertTriangle : null;
              const value = isUnknown
                ? approx(item.current, item.unit)
                : `${approxNumber(item.current, item.unit)} / ${item.limit} ${item.unit}`;
              return (
                <View
                  key={item.key}
                  className={i > 0 ? "mt-2" : ""}
                  accessible
                  accessibilityLabel={loading ? item.label : `${item.label}: ${value}. ${STATUS_TEXT[level]}`}
                >
                  <View className="flex-row items-center">
                    {Icon ? <Icon size={14} color={colors.heroForeground} style={{ marginRight: 4 }} /> : null}
                    <Text className="flex-1 text-caption font-bold text-hero-foreground" numberOfLines={1}>{item.label}</Text>
                    <Text className="text-caption text-hero-foreground" style={{ fontVariant: ["tabular-nums"] }}>
                      {loading ? "–" : value}
                    </Text>
                  </View>
                  <View className="rounded-full overflow-hidden mt-0.5" style={{ height: 6, backgroundColor: "rgba(255,255,255,0.22)" }}>
                    <View
                      className="h-full rounded-full"
                      style={{ width: `${blank ? 0 : Math.min(1, ratio) * 100}%`, backgroundColor: BAR[level] }}
                    />
                  </View>
                </View>
              );
            })}
            {calories ? (
              <View className="flex-row mt-2">
                <Text className="flex-1 text-caption text-hero-foreground">Energy</Text>
                <Text className="text-caption text-hero-foreground">{loading ? "–" : calories}</Text>
              </View>
            ) : null}
          </View>
        </View>
      </View>
    </View>
  );
}
