import { Pressable, Text, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Stop } from "react-native-svg";
import { ChevronRight, Flame } from "lucide-react-native";
import { useTheme } from "@/lib/theme";
import HeroCard from "./HeroCard";

/**
 * Home hero: today's Kidney Score ring and streak.
 * Level / XP lives on Profile.
 */
export default function KidneyScoreHero({
  score,
  verdict,
  message,
  streak,
  onPressStreak,
}: {
  /** null = nothing logged yet today. */
  score: number | null;
  verdict: string;
  message: string;
  streak: number;
  onPressStreak: () => void;
}) {
  const { colors } = useTheme();
  const r = 44;
  const circ = 2 * Math.PI * r;
  const pct = score == null ? 0 : score / 100;

  return (
    <HeroCard>
      <View className="flex-row items-center">
        <View
          accessible
          accessibilityLabel={
            score == null
              ? "Kidney Score: log a meal to get today's score"
              : `Kidney Score ${score} out of 100, ${verdict}`
          }
        >
          <Svg width={108} height={108} viewBox="0 0 108 108" style={{ transform: [{ rotate: "-90deg" }] }}>
            <Defs>
              <LinearGradient id="ring" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={colors.primary} />
                <Stop offset="1" stopColor={colors.fluid} />
              </LinearGradient>
            </Defs>
            <Circle cx={54} cy={54} r={r} fill="none" stroke={colors.muted} strokeWidth={12} />
            <Circle
              cx={54}
              cy={54}
              r={r}
              fill="none"
              stroke="url(#ring)"
              strokeWidth={12}
              strokeLinecap="round"
              strokeDasharray={`${pct * circ} ${circ}`}
            />
          </Svg>
          <View className="absolute inset-0 items-center justify-center">
            <Text className="text-display font-bold text-foreground">{score == null ? "–" : score}</Text>
            <Text className="text-caption text-muted-foreground">/ 100</Text>
          </View>
        </View>
        <View className="flex-1 ml-4">
          <Text className="text-caption font-bold text-muted-foreground">Today's Kidney Score</Text>
          <Text className="text-title font-bold text-foreground mt-1">{verdict}</Text>
          <Text className="text-caption text-foreground mt-1">{message}</Text>
        </View>
      </View>

      <Pressable
        onPress={onPressStreak}
        accessibilityRole="button"
        accessibilityLabel={`${streak} day streak. Open streak calendar`}
        className="flex-row items-center self-start rounded-full px-4 min-h-touch mt-4 bg-phosphorus-soft border border-phosphorus/30 active:opacity-80"
      >
        <Flame size={20} color={colors.phosphorus} fill={streak > 0 ? colors.phosphorus : "transparent"} />
        <Text className="text-body font-bold text-foreground ml-2">
          {streak > 0 ? `${streak} day streak` : "Start a streak today"}
        </Text>
        <ChevronRight size={18} color={colors.phosphorus} style={{ marginLeft: 4 }} />
      </Pressable>
    </HeroCard>
  );
}
