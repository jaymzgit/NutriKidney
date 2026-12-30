import { Image, View } from "react-native";
import Svg, { Circle } from "react-native-svg";
import { Utensils } from "lucide-react-native";
import { useTheme } from "@/lib/theme";
import { STATUS } from "./StatusBadge";
import type { StatusLevel } from "./StatusBadge";

/** Share of a limit → status, used by every nutrient readout. */
export function levelForRatio(ratio: number, isUnknown = false): StatusLevel {
  if (isUnknown) return "unknown";
  return ratio > 1 ? "danger" : ratio >= 0.8 ? "caution" : "safe";
}

/** The day plate: a white plate whose rim fills with the score. */
export default function Plate({
  size,
  ratio,
  color,
  children,
}: {
  size: number;
  /** 0 to 1. */
  ratio: number;
  color: string;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  const r = 86;
  const around = 2 * Math.PI * r;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 200 200">
        <Circle cx={100} cy={100} r={99} fill={colors.plate} />
        <Circle cx={100} cy={100} r={r} stroke={colors.muted} strokeWidth={13} fill="none" />
        {ratio > 0 ? (
          <Circle
            cx={100}
            cy={100}
            r={r}
            stroke={color}
            strokeWidth={13}
            strokeLinecap="round"
            strokeDasharray={`${Math.min(1, ratio) * around} ${around}`}
            transform="rotate(-90 100 100)"
            fill="none"
          />
        ) : null}
      </Svg>
      <View className="absolute inset-0 items-center justify-center">{children}</View>
    </View>
  );
}

/** Small plate for one meal: its photo in the middle, its status on the rim. */
export function MealPlate({ photo, level }: { photo?: string; level: StatusLevel }) {
  const { colors } = useTheme();
  return (
    <View
      className="items-center justify-center bg-card"
      style={{
        width: 56,
        height: 56,
        borderRadius: 28,
        borderWidth: 3,
        borderColor: level === "unknown" ? colors.border : colors[STATUS[level].fg],
      }}
    >
      {photo ? (
        <Image source={{ uri: photo }} style={{ width: 44, height: 44, borderRadius: 22 }} />
      ) : (
        <View className="bg-muted items-center justify-center" style={{ width: 44, height: 44, borderRadius: 22 }}>
          <Utensils size={20} color={colors.mutedForeground} />
        </View>
      )}
    </View>
  );
}
