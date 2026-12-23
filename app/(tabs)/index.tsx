import { useCallback, useMemo, useState } from "react";
import { Pressable, RefreshControl, Text, View } from "react-native";
import { useRouter } from "expo-router";
import {
  Activity,
  BookOpen,
  Camera,
  CalendarDays,
  ChefHat,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  FileText,
  Flame,
  Lightbulb,
  ScanText,
  Trophy,
  Utensils,
} from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import { useAuth } from "@/lib/AuthContext";
import { getLimitsForStage, isTreatmentStage, stageLabel, stageShort } from "@/lib/ckdLimits";
import { getRiskLevel } from "@/lib/riskEngine";
import { useTheme } from "@/lib/theme";
import NutrientGrid from "@/components/NutrientGrid";
import MealCard from "@/components/MealCard";
import { NutrientAlertData } from "@/components/NutrientAlert";
import { useMeals } from "@/lib/useMeals";
import { computeStreaks } from "@/lib/streak";
import { useFluids } from "@/lib/fluids";
import { dailyQuests, kidneyScore, scoreVerdict } from "@/lib/gamification";
import { getRecommendations, tipOfTheDay } from "@/lib/recommendations";
import KidneyScoreHero from "@/components/KidneyScoreHero";
import QuestList from "@/components/QuestList";
import FluidCard from "@/components/FluidCard";
import Screen from "@/components/Screen";
import Card from "@/components/Card";
import SectionTitle from "@/components/SectionTitle";
import SectionDivider from "@/components/SectionDivider";
import Banner from "@/components/Banner";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import SyncStatusBanner from "@/components/SyncStatusBanner";
import { approxNumber } from "@/lib/estimate";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import LoadingState from "@/components/LoadingState";
import References from "@/components/References";

/** Colourful shortcut — half width, icon beside a label that can wrap. */
function Tile({
  icon: Icon,
  label,
  bg,
  fg,
  onPress,
}: {
  icon: LucideIcon;
  label: string;
  bg: string;
  fg: string;
  onPress: () => void;
}) {
  return (
    <View className="w-1/2 p-1">
      <Pressable
        onPress={onPress}
        accessibilityRole="button"
        accessibilityLabel={label}
        className={`flex-row items-center rounded-md px-3 min-h-[64px] overflow-hidden active:opacity-80 ${bg}`}
      >
        <View
          pointerEvents="none"
          className="absolute -right-5 -bottom-5 h-14 w-14 rounded-full"
          style={{ backgroundColor: fg, opacity: 0.12 }}
        />
        <View className="h-10 w-10 rounded-full bg-card items-center justify-center">
          <Icon size={20} color={fg} strokeWidth={2.25} />
        </View>
        <Text className="flex-1 text-body font-bold text-foreground ml-3">{label}</Text>
      </Pressable>
    </View>
  );
}

export default function Home() {
  const { user } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const { meals, loading, error, refetch } = useMeals();
  const [refreshing, setRefreshing] = useState(false);
  const [tipOpen, setTipOpen] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, [refetch]);

  const todayMeals = useMemo(() => {
    const today = new Date().toDateString();
    return meals.filter(
      (m) => new Date(m.logged_at).toDateString() === today
    );
  }, [meals]);

  const totals = useMemo(() => {
    return todayMeals.reduce(
      (acc, meal) => ({
        calories: acc.calories + (meal.total_calories || 0),
        potassium: acc.potassium + (meal.total_potassium || 0),
        phosphorus: acc.phosphorus + (meal.total_phosphorus || 0),
        sodium: acc.sodium + (meal.total_sodium || 0),
        protein: acc.protein + (meal.total_protein || 0),
      }),
      { calories: 0, potassium: 0, phosphorus: 0, sodium: 0, protein: 0 }
    );
  }, [todayMeals]);

  const ckdStage = user?.ckd_stage ?? null;
  const weightKg = user?.weight_kg ?? null;
  const limits = getLimitsForStage(ckdStage, weightKg);
  const risk = getRiskLevel(totals, ckdStage, weightKg);

  const streakStats = useMemo(() => computeStreaks(meals), [meals]);
  const streak = streakStats.current;

  const nutrientAlerts = useMemo<NutrientAlertData[]>(() => {
    if (!ckdStage) return [];
    const checks: NutrientAlertData[] = [
      { key: "potassium", label: "Potassium", unit: "mg", total: totals.potassium, limit: limits.potassium },
      { key: "phosphorus", label: "Phosphorus", unit: "mg", total: totals.phosphorus, limit: limits.phosphorus },
      { key: "sodium", label: "Sodium", unit: "mg", total: totals.sodium, limit: limits.sodium },
      { key: "protein", label: "Protein", unit: "g", total: totals.protein, limit: limits.protein },
    ];
    return checks
      .filter((c) => c.total > c.limit)
      .map((c) => {
        let topItem: string | null = null;
        let topVal = 0;
        todayMeals.forEach((meal) => {
          meal.meal_items?.forEach((item: any) => {
            const v = item[c.key] || 0;
            if (v > topVal) {
              topVal = v;
              topItem = item.food_name;
            }
          });
        });
        return { ...c, topItem, topVal };
      });
  }, [totals, limits, ckdStage, todayMeals]);

  const greeting = useMemo(() => {
    const h = new Date().getHours();
    if (h < 12) return "Good morning";
    if (h < 17) return "Good afternoon";
    return "Good evening";
  }, []);

  const firstName = user?.full_name?.trim().split(" ")[0] || "User";
  const todayDate = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const fluids = useFluids(user?.id);
  const hasStage = !!ckdStage;

  const todayScore = todayMeals.length > 0 ? kidneyScore(totals, limits) : null;
  const verdict =
    todayScore == null
      ? "Ready when you are"
      : hasStage
      ? scoreVerdict(todayScore).label
      : "Set your stage";
  const heroMessage =
    todayScore == null
      ? "Log your first meal today to get a score."
      : !hasStage
      ? "Add your CKD stage in Settings for a personal score."
      : risk.message;

  const quests = dailyQuests(todayMeals, limits, fluids.entries.length, hasStage);

  const tip = useMemo(
    () =>
      tipOfTheDay(
        getRecommendations({
          stage: ckdStage,
          hasDiabetes: user?.has_diabetes,
          hasHypertension: user?.has_hypertension,
          today: totals,
          limits,
        })
      ),
    [ckdStage, user?.has_diabetes, user?.has_hypertension, totals, limits]
  );

  const initialLoad = loading && meals.length === 0 && !refreshing;

  return (
    <Screen
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={colors.primary}
          colors={[colors.primary]}
          progressBackgroundColor={colors.card}
        />
      }
    >
      {/* Greeting */}
      <View className="flex-row items-start pt-3 pb-4">
        <View className="flex-1">
          <Text className="text-title font-bold text-foreground" accessibilityRole="header">
            {greeting}, {firstName}
          </Text>
          <Text className="text-body text-muted-foreground mt-1">{todayDate}</Text>
        </View>
        <Pressable
          onPress={() => router.navigate("/(tabs)/profile")}
          accessibilityRole="button"
          accessibilityLabel={`${stageLabel(ckdStage)}. Open profile`}
          className="bg-primary-soft rounded-sm px-4 py-2 items-center ml-2 active:opacity-80"
        >
          <Text className="text-caption font-bold text-primary">
            {isTreatmentStage(ckdStage) ? "Treatment" : "CKD stage"}
          </Text>
          <Text className="text-title font-bold text-primary">{stageShort(ckdStage)}</Text>
        </Pressable>
      </View>

      <MedicalDisclaimer />
      <SyncStatusBanner />

      {initialLoad ? (
        <LoadingState label="Loading today's meals…" />
      ) : error ? (
        <Card>
          <ErrorState
            title="Couldn't load your meals"
            message="Your daily totals can't be shown right now. Check your connection and try again."
            onRetry={refetch}
          />
        </Card>
      ) : (
        <>
          <KidneyScoreHero
            score={todayScore}
            verdict={verdict}
            message={heroMessage}
            streak={streak}
            onPressStreak={() => router.navigate("/streak")}
          />

          {nutrientAlerts.length > 0 ? (
            <Banner
              tone="danger"
              title={`${nutrientAlerts.length} nutrient${nutrientAlerts.length > 1 ? "s" : ""} over your limit`}
              message="Tap to see which foods and what to swap"
              onPress={() => router.push("/alerts")}
            />
          ) : null}

          {/* Nutrients */}
          <Card className="mb-4">
            <SectionTitle
              icon={Activity}
              tone="sodium"
              title="Today's nutrients"
              action={
                <Text className="text-caption font-bold text-muted-foreground">
                  {approxNumber(totals.calories, "kcal")} / {limits.calories} kcal
                </Text>
              }
            />
            {!ckdStage ? (
              <Banner
                tone="info"
                title="Set your CKD stage"
                message="Get limits made for you in Settings"
                onPress={() => router.navigate("/settings?tab=health")}
              />
            ) : !weightKg ? (
              <Banner
                tone="caution"
                title="Add your weight"
                message="For accurate calorie & protein limits"
                onPress={() => router.navigate("/(tabs)/profile")}
              />
            ) : null}
            <NutrientGrid
              isUnknown={!ckdStage}
              items={[
                { key: "sodium", label: "Sodium", current: totals.sodium, limit: limits.sodium, unit: "mg" },
                { key: "potassium", label: "Potassium", current: totals.potassium, limit: limits.potassium, unit: "mg" },
                { key: "phosphorus", label: "Phosphorus", current: totals.phosphorus, limit: limits.phosphorus, unit: "mg" },
                { key: "protein", label: "Protein", current: totals.protein, limit: limits.protein, unit: "g" },
              ]}
            />
          </Card>

          <SectionDivider label="Track today" tone="gold" />
          <QuestList quests={quests} />

          <FluidCard
            total={fluids.total}
            goal={fluids.goal}
            count={fluids.entries.length}
            onAdd={fluids.add}
            onUndo={fluids.undo}
          />

          <SectionDivider label="Explore" tone="phosphorus" />
          {tip ? (
            <View className="bg-gold-soft border-l-4 border-gold rounded-md mb-4">
              <Pressable
                onPress={() => setTipOpen((o) => !o)}
                accessibilityRole="button"
                accessibilityState={{ expanded: tipOpen }}
                accessibilityHint={tipOpen ? "Hides the tip" : "Shows the tip"}
                className="p-4 active:opacity-80"
              >
                <View className="flex-row items-center mb-1">
                  <Lightbulb size={20} color={colors.gold} />
                  <Text className="flex-1 text-caption font-bold text-gold ml-2">Tip of the day</Text>
                  {tipOpen ? <ChevronUp size={20} color={colors.gold} /> : <ChevronDown size={20} color={colors.gold} />}
                </View>
                <Text className="text-body font-bold text-foreground">{tip.title}</Text>
                {tipOpen ? (
                  <>
                    <Text className="text-caption text-foreground mt-1">{tip.body}</Text>
                    {tip.reason ? (
                      <Text className="text-caption font-bold text-muted-foreground mt-2">Why: {tip.reason}</Text>
                    ) : null}
                  </>
                ) : null}
              </Pressable>
              {tipOpen ? (
                <Pressable
                  onPress={() => router.navigate("/tips")}
                  accessibilityRole="link"
                  className="flex-row items-center min-h-touch px-4 border-t border-gold/20 active:opacity-80"
                >
                  <Text className="flex-1 text-caption font-bold text-gold">All tips for you</Text>
                  <ChevronRight size={18} color={colors.gold} />
                </Pressable>
              ) : null}
            </View>
          ) : null}

          {/* Shortcuts */}
          <View className="flex-row flex-wrap -mx-1 mb-4">
            <Tile icon={ChefHat} label="Recipes" bg="bg-phosphorus-soft" fg={colors.phosphorus} onPress={() => router.navigate("/recipes")} />
            <Tile icon={CalendarDays} label="Meal plan" bg="bg-sodium-soft" fg={colors.sodium} onPress={() => router.navigate("/meal-plan")} />
            <Tile icon={Trophy} label="Achievements" bg="bg-gold-soft" fg={colors.gold} onPress={() => router.navigate("/achievements")} />
            <Tile icon={BookOpen} label="Diet tips" bg="bg-protein-soft" fg={colors.protein} onPress={() => router.navigate("/tips")} />
            <Tile icon={ScanText} label="Label check" bg="bg-caution-soft" fg={colors.caution} onPress={() => router.navigate("/label-check")} />
            <Tile icon={Flame} label="Streak calendar" bg="bg-info-soft" fg={colors.info} onPress={() => router.navigate("/streak")} />
            <Tile icon={FileText} label="Doctor report" bg="bg-fluid-soft" fg={colors.fluid} onPress={() => router.navigate("/report")} />
          </View>

          {/* Today's meals */}
          <SectionDivider label="Logged today" tone="primary" />
          <Card>
            <SectionTitle
              icon={Utensils}
              title="Today's meals"
              action={
                todayMeals.length > 0 ? (
                  <Text className="text-caption font-bold text-muted-foreground">
                    {todayMeals.length} logged
                  </Text>
                ) : undefined
              }
            />
            {todayMeals.length === 0 ? (
              <EmptyState
                icon={Utensils}
                title="Nothing logged yet today"
                message="Take a photo of your meal and we'll check it against your limits."
                action={{
                  label: "Log a meal",
                  icon: Camera,
                  onPress: () => router.navigate("/(tabs)/scan"),
                }}
              />
            ) : (
              todayMeals.map((meal) => <MealCard key={meal.id} meal={meal} />)
            )}
          </Card>
        </>
      )}
      <References keys={["Haron 2022", "MyFCD", "Yeo 2021", "KDIGO 2024", "KDOQI 2020"]} note="Food values come from Malaysian and Singapore food data; daily limits follow kidney nutrition guidelines." />
    </Screen>
  );
}
