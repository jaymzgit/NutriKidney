import { Text, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { useTheme } from "@/lib/theme";
import { approx, approxNumber } from "@/lib/estimate";
import { STATUS } from "./StatusBadge";
import type { StatusLevel } from "./StatusBadge";
import type { NutrientKey } from "./NutrientProgressBar";

export type NutrientGridItem = {
  key: NutrientKey;
  label: string;
  current: number;
  limit: number;
  unit: string;
};

/** Literal class names so Tailwind picks them up. */
const TILE: Record<NutrientKey, string> = {
  sodium: "bg-sodium-soft",
  potassium: "bg-potassium-soft",
  phosphorus: "bg-phosphorus-soft",
  protein: "bg-protein-soft",
};

function Tile({ item, isUnknown }: { item: NutrientGridItem; isUnknown: boolean }) {
  const { colors } = useTheme();
  const ratio = item.limit > 0 ? item.current / item.limit : 0;
  const level: StatusLevel = isUnknown ? "unknown" : ratio > 1 ? "danger" : ratio >= 0.8 ? "caution" : "safe";
  const s = STATUS[level];
  const Icon = s.icon;
  const status = isUnknown ? "No limit set" : level === "danger" ? "Over limit" : level === "caution" ? "Close to limit" : "Within limit";
  // Within limit → the nutrient's own colour; caution/danger → status colour.
  const ring = level === "safe" || level === "unknown" ? colors[item.key] : colors[s.fg];

  const r = 24;
  const circ = 2 * Math.PI * r;
  const pct = Math.min(1, ratio);
  const value = isUnknown ? approx(item.current, item.unit) : `${approxNumber(item.current, item.unit)} / ${item.limit} ${item.unit}`;

  return (
    <View
      className={`flex-row items-center rounded-md p-3 mb-2 ${TILE[item.key]}`}
      accessible
      accessibilityLabel={`${item.label}: ${value}. ${status}${level === "danger" ? `, over by ${approx(item.current - item.limit, item.unit)}` : ""}.`}
    >
      <View>
        <Svg width={56} height={56} viewBox="0 0 60 60" style={{ transform: [{ rotate: "-90deg" }] }}>
          <Circle cx={30} cy={30} r={r} fill="none" stroke={colors.card} strokeWidth={7} />
          <Circle
            cx={30}
            cy={30}
            r={r}
            fill="none"
            stroke={ring}
            strokeWidth={7}
            strokeLinecap="round"
            strokeDasharray={`${pct * circ} ${circ}`}
          />
        </Svg>
        <View className="absolute inset-0 items-center justify-center">
          <Text className="text-caption font-bold text-foreground" numberOfLines={1} adjustsFontSizeToFit>{isUnknown ? "–" : `${Math.round(ratio * 100)}%`}</Text>
        </View>
      </View>
      <View className="flex-1 ml-3">
        <View className="flex-row flex-wrap items-baseline justify-between">
          <Text className="text-body font-bold text-foreground">{item.label}</Text>
          <Text className="text-caption text-foreground ml-2">{value}</Text>
        </View>
        <View className="flex-row items-center mt-1">
          <Icon size={16} color={colors[s.fg]} strokeWidth={2.5} />
          <Text className={`text-caption font-bold ml-1 ${s.textClass}`}>{status}</Text>
        </View>
      </View>
    </View>
  );
}

/** One ring row per kidney nutrient — the main numbers on Home. */
export default function NutrientGrid({ items, isUnknown }: { items: NutrientGridItem[]; isUnknown: boolean }) {
  return (
    <View>
      {items.map((item) => (
        <Tile key={item.key} item={item} isUnknown={isUnknown} />
      ))}
    </View>
  );
}
