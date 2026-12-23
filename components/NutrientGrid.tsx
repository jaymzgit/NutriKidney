import { Text, View } from "react-native";
import { useTheme } from "@/lib/theme";
import { approx, approxNumber } from "@/lib/estimate";
import type { KidneyNutrient } from "@/lib/mealTargets";
import { STATUS } from "./StatusBadge";
import { levelForRatio } from "./Plate";

export type NutrientGridItem = {
  key: KidneyNutrient;
  label: string;
  current: number;
  limit: number;
  unit: string;
};

const STATUS_TEXT = {
  safe: "Within limit",
  caution: "Close to limit",
  danger: "Over limit",
  unknown: "No limit set",
};

/** One row per kidney nutrient: amount, bar and status in words. */
export default function NutrientGrid({ items, isUnknown }: { items: NutrientGridItem[]; isUnknown: boolean }) {
  const { colors } = useTheme();
  return (
    <View>
      {items.map((item, i) => {
        const ratio = item.limit > 0 ? item.current / item.limit : 0;
        const level = levelForRatio(ratio, isUnknown);
        const s = STATUS[level];
        const Icon = s.icon;
        const value = isUnknown
          ? approx(item.current, item.unit)
          : `${approxNumber(item.current, item.unit)} / ${item.limit} ${item.unit}`;
        return (
          <View
            key={item.key}
            className={i > 0 ? "mt-5" : ""}
            accessible
            accessibilityLabel={`${item.label}: ${value}. ${STATUS_TEXT[level]}${
              level === "danger" ? `, over by ${approx(item.current - item.limit, item.unit)}` : ""
            }.`}
          >
            <View className="flex-row flex-wrap items-baseline justify-between">
              <Text className="text-body font-bold text-foreground">{item.label}</Text>
              <Text className="text-body text-foreground" style={{ fontVariant: ["tabular-nums"] }}>{value}</Text>
            </View>
            <View className="h-2 rounded-full overflow-hidden bg-muted my-2">
              {isUnknown ? null : (
                <View
                  className="h-full rounded-full"
                  style={{ width: `${Math.min(1, ratio) * 100}%`, backgroundColor: colors[s.fg] }}
                />
              )}
            </View>
            <View className="flex-row items-center">
              <Icon size={16} color={colors[s.fg]} />
              <Text className={`text-caption ml-1 ${s.textClass}`}>{STATUS_TEXT[level]}</Text>
            </View>
          </View>
        );
      })}
    </View>
  );
}
