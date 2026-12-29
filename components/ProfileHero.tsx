import { Pressable, Text, View } from "react-native";
import { ChevronRight } from "lucide-react-native";
import { useTheme } from "@/lib/theme";
import Card from "./Card";
import Skeleton, { Bone } from "./Skeleton";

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
  levelStatus,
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
  /** XP comes from the meal list, so show no level until that has loaded. */
  levelStatus: "loading" | "error" | "ready";
  onPressLevel: () => void;
}) {
  const { colors } = useTheme();
  const pct = xpNext > xpFloor ? Math.min(1, (xp - xpFloor) / (xpNext - xpFloor)) : 0;

  return (
    <Card className="mb-4">
      <View className="flex-row items-center">
        <View className="h-16 w-16 rounded-full items-center justify-center bg-hero">
          <Text className="text-display font-bold text-hero-foreground">{initial}</Text>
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
          <Text className="text-caption font-bold text-primary mt-1">{stage}</Text>
        </View>
      </View>

      {levelStatus === "loading" ? (
        <View className="border-t border-border pt-4 mt-5">
          <Skeleton label="Loading your level">
            <Bone className="h-6 w-1/2" />
            <Bone className="h-2 w-full mt-3" />
            <Bone className="h-5 w-2/3 mt-2" />
          </Skeleton>
        </View>
      ) : levelStatus === "error" ? (
        <Text className="text-body text-muted-foreground border-t border-border pt-4 mt-5">
          Your level could not be loaded. It will show when you are back online.
        </Text>
      ) : (
        <Pressable
          onPress={onPressLevel}
          accessibilityRole="button"
          accessibilityLabel={`Level ${level}, ${levelName}. ${xp} XP, ${xpNext - xp} to the next level. Open achievements`}
          className="border-t border-border pt-4 mt-5 active:opacity-70"
        >
          <View className="flex-row items-center">
            <Text className="flex-1 text-body font-bold text-foreground" numberOfLines={1}>
              Level {level} · {levelName}
            </Text>
            <ChevronRight size={20} color={colors.mutedForeground} />
          </View>
          <View className="h-2 rounded-full overflow-hidden mt-3 bg-muted">
            <View className="h-full rounded-full bg-telang" style={{ width: `${pct * 100}%` }} />
          </View>
          <Text className="text-caption text-muted-foreground mt-2">
            {xp} XP · {xpNext - xp} XP to level {level + 1}
          </Text>
        </Pressable>
      )}
    </Card>
  );
}
