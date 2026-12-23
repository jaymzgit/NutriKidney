import { Pressable, Text, View } from "react-native";
import Svg, { Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { ChevronRight, Sparkles } from "lucide-react-native";
import { useTheme } from "@/lib/theme";
import HeroCard from "./HeroCard";

/** Profile header card: who you are, your stage, and level / XP progress. */
export default function ProfileHero({
  initial,
  name,
  email,
  stage,
  level,
  levelName,
  xp,
  xpFloor,
  xpNext,
  onPressLevel,
}: {
  initial: string;
  name: string;
  email?: string;
  stage: string;
  level: number;
  levelName: string;
  xp: number;
  xpFloor: number;
  xpNext: number;
  onPressLevel: () => void;
}) {
  const { colors } = useTheme();
  const pct = xpNext > xpFloor ? Math.min(1, (xp - xpFloor) / (xpNext - xpFloor)) : 0;

  return (
    <HeroCard>
      <View className="flex-row items-center">
        <View className="h-16 w-16 rounded-full items-center justify-center bg-primary">
          <Text className="text-display font-bold text-primary-foreground">{initial}</Text>
        </View>
        <View className="ml-4 flex-1">
          <Text className="text-title font-bold text-foreground" numberOfLines={1}>
            {name}
          </Text>
          {email ? (
            <Text className="text-caption text-muted-foreground" numberOfLines={1}>
              {email}
            </Text>
          ) : null}
          <View className="self-start rounded-full px-3 py-1 mt-2 bg-primary-soft">
            <Text className="text-caption font-bold text-primary">{stage}</Text>
          </View>
        </View>
      </View>

      <Pressable
        onPress={onPressLevel}
        accessibilityRole="button"
        accessibilityLabel={`Level ${level}, ${levelName}. ${xp} XP, ${xpNext - xp} to the next level. Open achievements`}
        className="rounded-md p-4 mt-4 bg-gold-soft border border-gold/30 active:opacity-80"
      >
        <View className="flex-row items-center">
          <View className="h-8 w-8 rounded-full bg-gold items-center justify-center">
            <Sparkles size={16} color={colors.card} />
          </View>
          <Text className="flex-1 ml-2 text-body font-bold text-foreground" numberOfLines={1}>
            Level {level} · {levelName}
          </Text>
          <ChevronRight size={18} color={colors.gold} />
        </View>
        <View className="h-3 rounded-full overflow-hidden mt-3 bg-card">
          <View style={{ width: `${pct * 100}%`, height: "100%" }}>
            <Svg width="100%" height="100%">
              <Defs>
                <LinearGradient id="xp" x1="0" y1="0" x2="1" y2="0">
                  <Stop offset="0" stopColor={colors.gold} />
                  <Stop offset="0.5" stopColor={colors.phosphorus} />
                  <Stop offset="1" stopColor={colors.potassium} />
                </LinearGradient>
              </Defs>
              <Rect width="100%" height="100%" rx={6} fill="url(#xp)" />
            </Svg>
          </View>
        </View>
        <Text className="text-caption text-foreground mt-2">
          <Text className="font-bold">{xp} XP</Text> · {xpNext - xp} XP to level {level + 1}
        </Text>
      </Pressable>
    </HeroCard>
  );
}
