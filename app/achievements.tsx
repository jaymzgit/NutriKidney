import { useMemo } from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Check, Lock } from "lucide-react-native";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import Card from "@/components/Card";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import Skeleton, { Bone } from "@/components/Skeleton";
import ErrorState from "@/components/ErrorState";
import RefreshNote from "@/components/RefreshNote";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/AuthContext";
import { useMeals } from "@/lib/useMeals";
import { getLimitsForStage } from "@/lib/ckdLimits";
import { computeStreaks } from "@/lib/streak";
import { computeBadges, levelFor, totalXp } from "@/lib/gamification";

export default function Achievements() {
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { meals, loading, refreshing, error, hasData, refetch } = useMeals();
  const hasStage = !!user?.ckd_stage;
  const limits = getLimitsForStage(user?.ckd_stage, user?.weight_kg, user?.has_diabetes);

  const { xp, lvl, badges } = useMemo(() => {
    const xp = totalXp(meals, limits, hasStage);
    const streaks = computeStreaks(meals);
    return {
      xp,
      lvl: levelFor(xp),
      badges: computeBadges(meals, limits, streaks.longest, hasStage),
    };
  }, [meals, limits, hasStage]);

  const earned = badges.filter((b) => b.earned).length;
  const xpPct = (xp - lvl.current) / (lvl.next - lvl.current);

  return (
    <Screen
      header={
        <ScreenHeader
          title="Achievements"
          subtitle={hasData ? `${earned} of ${badges.length} badges earned` : undefined}
          onBack={() => router.back()}
        />
      }
    >
      <MedicalDisclaimer />

      {loading ? (
        <Skeleton label="Loading your achievements">
          <Bone className="h-[196px] w-full rounded-md mb-4" />
          <View className="flex-row flex-wrap -mx-1">
            {[0, 1, 2, 3].map((i) => (
              <View key={i} className="w-1/2 p-1">
                <Bone className="h-[200px] w-full rounded-md" />
              </View>
            ))}
          </View>
        </Skeleton>
      ) : !hasData ? (
        <Card>
          <ErrorState title="Couldn't load your achievements" onRetry={refetch} />
        </Card>
      ) : (
      <>
      {error ? <RefreshNote onRetry={refetch} busy={refreshing} /> : null}
      <Card className="mb-4">
        <Text className="text-caption text-muted-foreground">Level {lvl.level}</Text>
        <Text className="text-title font-bold text-foreground">{lvl.name}</Text>
        <View className="h-2 bg-muted rounded-full overflow-hidden mt-4">
          <View className="h-full rounded-full bg-telang" style={{ width: `${Math.min(1, xpPct) * 100}%` }} />
        </View>
        <Text className="text-caption text-muted-foreground mt-2">
          {xp} XP · {lvl.next - xp} XP to level {lvl.level + 1}
        </Text>
        <Text className="text-caption text-foreground mt-3">
          Earn XP by logging meals (10 each, up to 4 a day), staying within your limits (20 a day)
          and cooking with herbs instead of salt (15 a meal).
        </Text>
      </Card>

      <View className="flex-row flex-wrap -mx-1">
        {badges.map((b) => {
          const Icon = b.earned ? b.icon : Lock;
          return (
            <View
              key={b.key}
              className="w-1/2 p-1"
              accessible
              accessibilityLabel={`${b.title}. ${b.description}. ${b.earned ? "Unlocked" : `Locked, ${b.progress} of ${b.target}`}`}
            >
              <View
                className={`flex-1 items-center rounded-md border border-border p-4 ${b.earned ? "bg-card" : ""}`}
              >
                <View
                  className={`h-14 w-14 rounded-full items-center justify-center mb-2 ${b.earned ? "bg-mango-soft" : "bg-muted"}`}
                >
                  <Icon size={24} color={b.earned ? colors.mango : colors.mutedForeground} />
                </View>
                <Text className={`text-body font-bold text-center ${b.earned ? "text-foreground" : "text-muted-foreground"}`}>
                  {b.title}
                </Text>
                <Text className="flex-1 text-caption text-muted-foreground text-center mt-1">{b.description}</Text>
                {b.earned ? (
                  <View className="flex-row items-center mt-3">
                    <Check size={14} color={colors.primary} />
                    <Text className="text-caption font-bold text-primary ml-1">Unlocked</Text>
                  </View>
                ) : (
                  <View className="self-stretch mt-3">
                    <View className="h-2 rounded-full bg-muted overflow-hidden">
                      <View
                        style={{ width: `${(b.progress / b.target) * 100}%`, height: "100%", backgroundColor: colors.mutedForeground }}
                      />
                    </View>
                    <Text className="text-caption font-bold text-muted-foreground text-center mt-1">
                      {b.progress} / {b.target}
                    </Text>
                  </View>
                )}
              </View>
            </View>
          );
        })}
      </View>
      </>
      )}
    </Screen>
  );
}
