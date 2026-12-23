import { Image, View } from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { Utensils } from "lucide-react-native";
import { useTheme } from "@/lib/theme";
import { STATUS } from "./StatusBadge";
import type { StatusLevel } from "./StatusBadge";

/** Share of a limit → status, used by every nutrient readout. */
export function levelForRatio(ratio: number, isUnknown = false): StatusLevel {
  if (isUnknown) return "unknown";
  return ratio > 1 ? "danger" : ratio >= 0.8 ? "caution" : "safe";
}

const GAP = 7; // degrees left open at each end of a quarter

/** Arc on a 200×200 canvas; 0° is 12 o'clock, clockwise. */
function arc(r: number, from: number, to: number) {
  const pt = (deg: number) => {
    const a = ((deg - 90) * Math.PI) / 180;
    return `${(100 + r * Math.cos(a)).toFixed(2)} ${(100 + r * Math.sin(a)).toFixed(2)}`;
  };
  return `M ${pt(from)} A ${r} ${r} 0 0 1 ${pt(to)}`;
}

/**
 * The day plate: a quarter of the rim per nutrient, filling towards its limit.
 * `ratios` go clockwise from the top right. Colour shows status, not the nutrient.
 */
export default function Plate({
  size,
  ratios,
  isUnknown,
  children,
}: {
  size: number;
  ratios: number[];
  isUnknown: boolean;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  const span = 90 - GAP * 2;
  return (
    <View style={{ width: size, height: size }}>
      <Svg width={size} height={size} viewBox="0 0 200 200">
        <Circle cx={100} cy={100} r={99} fill={colors.plate} />
        <Circle cx={100} cy={100} r={70} fill={colors.background} stroke={colors.border} strokeWidth={1} />
        {ratios.map((ratio, i) => {
          const start = i * 90 + GAP;
          const fill = Math.min(1, ratio);
          return [
            <Path key={`t${i}`} d={arc(84, start, start + span)} stroke={colors.muted} strokeWidth={11} strokeLinecap="round" fill="none" />,
            fill > 0 && !isUnknown ? (
              <Path
                key={`f${i}`}
                d={arc(84, start, start + span * fill)}
                stroke={colors[STATUS[levelForRatio(ratio)].fg]}
                strokeWidth={11}
                strokeLinecap="round"
                fill="none"
              />
            ) : null,
          ];
        })}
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
