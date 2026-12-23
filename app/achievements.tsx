import { useMemo } from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Check, Lock, Sparkles } from "lucide-react-native";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/AuthContext";
import { useMeals } from "@/lib/useMeals";
import { getLimitsForStage } from "@/lib/ckdLimits";
import { computeStreaks } from "@/lib/streak";
import { computeBadges, levelFor, totalXp } from "@/lib/gamification";
import type { BadgeTone } from "@/lib/gamification";

/** Literal class names per badge colour so Tailwind picks them up. */
const TONE: Record<BadgeTone, { box: string; text: string }> = {
  gold: { box: "bg-gold-soft border-gold", text: "text-gold" },
  phosphorus: { box: "bg-phosphorus-soft border-phosphorus", text: "text-phosphorus" },
  caution: { box: "bg-caution-soft border-caution", text: "text-caution" },
  potassium: { box: "bg-potassium-soft border-potassium", text: "text-potassium" },
  sodium: { box: "bg-sodium-soft border-sodium", text: "text-sodium" },
  info: { box: "bg-info-soft border-info", text: "text-info" },
  protein: { box: "bg-protein-soft border-protein", text: "text-protein" },
  primary: { box: "bg-primary-soft border-primary", text: "text-primary" },
  fluid: { box: "bg-fluid-soft border-fluid", text: "text-fluid" },
};

export default function Achievements() {
  const router = useRouter();
  const { colors, shadow } = useTheme();
  const { user } = useAuth();
  const { meals } = useMeals();
  const hasStage = !!user?.ckd_stage;
  const limits = getLimitsForStage(user?.ckd_stage, user?.weight_kg);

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
          subtitle={`${earned} of ${badges.length} badges earned`}
          onBack={() => router.back()}
        />
      }
    >
      <MedicalDisclaimer />

      <View className="bg-gold-soft rounded-lg p-5 mb-4">
        <View className="flex-row items-center">
          <View className="h-14 w-14 rounded-full bg-card items-center justify-center">
            <Sparkles size={28} color={colors.gold} />
          </View>
          <View className="flex-1 ml-4">
            <Text className="text-caption font-bold text-gold">Level {lvl.level}</Text>
            <Text className="text-title font-bold text-foreground">{lvl.name}</Text>
            <Text className="text-caption text-foreground">
              {xp} XP · {lvl.next - xp} XP to level {lvl.level + 1}
            </Text>
          </View>
        </View>
        <View className="h-3 bg-card rounded-full overflow-hidden mt-4">
          <View style={{ width: `${Math.min(1, xpPct) * 100}%`, height: "100%", backgroundColor: colors.gold }} />
        </View>
        <Text className="text-caption text-foreground mt-3">
          Earn XP by logging meals (10 each, up to 4 a day), staying within your limits (20 a day)
          and cooking with herbs instead of salt (15 a meal).
        </Text>
      </View>

      <View className="flex-row flex-wrap -mx-1">
        {badges.map((b) => {
          const Icon = b.earned ? b.icon : Lock;
          const t = TONE[b.tone];
          return (
            <View
              key={b.key}
              className="w-1/2 p-1"
              accessible
              accessibilityLabel={`${b.title}. ${b.description}. ${b.earned ? "Unlocked" : `Locked, ${b.progress} of ${b.target}`}`}
            >
              <View
                className={`flex-1 items-center rounded-md border-2 p-4 ${b.earned ? `${t.box}` : "bg-card border-border"}`}
                style={b.earned ? shadow : undefined}
              >
                <View
                  className="h-14 w-14 rounded-full items-center justify-center mb-2"
                  style={{ backgroundColor: b.earned ? colors[b.tone] : colors.muted }}
                >
                  <Icon size={26} color={b.earned ? colors.card : colors.mutedForeground} />
                </View>
                <Text className={`text-body font-bold text-center ${b.earned ? "text-foreground" : "text-muted-foreground"}`}>
                  {b.title}
                </Text>
                <Text className="flex-1 text-caption text-muted-foreground text-center mt-1">{b.description}</Text>
                {b.earned ? (
                  <View className="flex-row items-center rounded-full px-3 py-1 mt-3 bg-card">
                    <Check size={14} color={colors[b.tone]} strokeWidth={3} />
                    <Text className={`text-caption font-bold ml-1 ${t.text}`}>Unlocked</Text>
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
    </Screen>
  );
}
