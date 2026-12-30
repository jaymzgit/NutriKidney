import { useMemo, useState } from "react";
import { Pressable, RefreshControl, Text, View } from "react-native";
import { useRouter } from "expo-router";
import type { Href } from "expo-router";
import { ChevronDown, ChevronRight, ChevronUp, Flame, Lightbulb, Search } from "lucide-react-native";
import { useAuth } from "@/lib/AuthContext";
import { getLimitsForStage, stageLabel } from "@/lib/ckdLimits";
import { getRiskLevel } from "@/lib/riskEngine";
import { useTheme } from "@/lib/theme";
import { useThrottled } from "@/lib/timing";
import { TOOLS } from "@/lib/appSections";
import type { Feature } from "@/lib/appSections";
import { useWide } from "@/lib/useWide";
import { useCommandPalette } from "@/components/CommandPalette";
import MealCard from "@/components/MealCard";
import { NutrientAlertData } from "@/components/NutrientAlert";
import { useMeals } from "@/lib/useMeals";
import { computeStreaks } from "@/lib/streak";
import { useFluids } from "@/lib/fluids";
import { dailyQuests, kidneyScore, scoreVerdict } from "@/lib/gamification";
import { getRecommendations, tipOfTheDay } from "@/lib/recommendations";
import KidneyScoreHero, { HERO_GLASS } from "@/components/KidneyScoreHero";
import type { HeroNutrient } from "@/components/KidneyScoreHero";
import QuestList from "@/components/QuestList";
import FluidCard from "@/components/FluidCard";
import IconSpot from "@/components/IconSpot";
import Screen from "@/components/Screen";
import Card from "@/components/Card";
import SectionTitle from "@/components/SectionTitle";
import Banner from "@/components/Banner";
import SyncStatusBanner from "@/components/SyncStatusBanner";
import { approxNumber } from "@/lib/estimate";
import { useOfflineSync } from "@/lib/offlineQueue";
import ErrorState from "@/components/ErrorState";
import Skeleton, { Bone } from "@/components/Skeleton";
import RefreshNote from "@/components/RefreshNote";

/** A tool with no place in the bottom bar: icon over its name. */
function Tool({ item, onPress }: { item: Feature; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.label}. ${item.hint}`}
      className="flex-1 items-center px-1 py-3 active:opacity-70"
    >
      <IconSpot icon={item.icon} tone={item.tone} />
      <Text className="text-caption font-bold text-foreground text-center mt-1">{item.label}</Text>
    </Pressable>
  );
}

/** Same shape as the meals card, so nothing jumps when meals arrive. */
function HomeSkeleton() {
  return (
    <Skeleton label="Loading today's meals">
      <View className="bg-card border border-border rounded-md p-4 mb-3">
        <Bone className="h-5 w-1/2" />
        {[0, 1].map((i) => (
          <View key={i} className="flex-row items-center mt-4">
            <Bone className="h-14 w-14 rounded-full" />
            <Bone className="h-5 flex-1 ml-3" />
          </View>
        ))}
      </View>
    </Skeleton>
  );
}

export default function Home() {
  const { user } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const { meals, loading, refreshing: updating, error, hasData, refetch } = useMeals();
  const { isOnline } = useOfflineSync();
  const [refreshing, setRefreshing] = useState(false);
  const [tipOpen, setTipOpen] = useState(false);
  const palette = useCommandPalette();
  const wide = useWide();

  const onRefresh = useThrottled(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, 2000);
  const go = useThrottled((href: string) => router.navigate(href as Href));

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
  const limits = getLimitsForStage(ckdStage, weightKg, user?.has_diabetes);
  const risk = getRiskLevel(totals, ckdStage, weightKg, user?.has_diabetes);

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

  const hour = new Date().getHours();
  const greeting =
    hour >= 5 && hour < 12 ? "Good morning" : hour >= 12 && hour < 18 ? "Good afternoon" : "Good evening";
  const todayDate = new Date().toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  const fluids = useFluids(user?.id);
  const hasStage = !!ckdStage;

  const todayScore = todayMeals.length > 0 ? kidneyScore(totals, limits) : null;
  const over = nutrientAlerts.length;
  // An exceeded limit always leads, even when the overall score is still high.
  const heroTitle =
    todayScore == null
      ? "Nothing logged yet today"
      : !hasStage
      ? "Set your CKD stage"
      : over > 0
      ? `Over ${over === 1 ? "1 limit" : `${over} limits`} today`
      : scoreVerdict(todayScore).label;
  const heroMessage =
    todayScore == null
      ? (wide ? "Log a meal to see your score" : "Tap Log below to add your first meal")
      : !hasStage
      ? "Your score needs the limits for your stage"
      : risk.message;

  const nutrients: HeroNutrient[] = [
    { key: "sodium", label: "Sodium", current: totals.sodium, limit: limits.sodium, unit: "mg" },
    { key: "potassium", label: "Potassium", current: totals.potassium, limit: limits.potassium, unit: "mg" },
    { key: "phosphorus", label: "Phosphorus", current: totals.phosphorus, limit: limits.phosphorus, unit: "mg" },
    { key: "protein", label: "Protein", current: totals.protein, limit: limits.protein, unit: "g" },
  ];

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

  return (
    <Screen
      hero={
        <KidneyScoreHero
          loading={loading}
          score={todayScore}
          title={hasData || loading ? heroTitle : "Your meals didn't load"}
          message={hasData || loading ? heroMessage : "Your totals will show once you are connected"}
          items={nutrients}
          calories={hasData && ckdStage ? `${approxNumber(totals.calories, "kcal")} / ${limits.calories} kcal` : undefined}
          isUnknown={!hasStage || !hasData}
          top={
            <>
              <View className="flex-row items-center mb-2">
                <View className="flex-1">
                  <Text className="text-body font-bold text-hero-foreground" accessibilityRole="header">
                    {greeting}
                  </Text>
                  <Text className="text-caption text-hero-foreground">
                    {todayDate}
                    {ckdStage ? ` · ${stageLabel(ckdStage).replace("CKD ", "").replace(/^./, (c) => c.toUpperCase())}` : ""}
                  </Text>
                </View>
                <Pressable
                  onPress={() => go("/streak")}
                  accessibilityRole="button"
                  accessibilityLabel={hasData ? `${streak} day streak. Open streak calendar` : "Open streak calendar"}
                  className="flex-row items-center min-h-touch px-3 active:opacity-70"
                >
                  <Flame size={20} color={colors.heroForeground} fill={streak > 0 ? colors.heroForeground : "none"} />
                  <Text className="text-body font-bold text-hero-foreground ml-1">{hasData ? streak : "–"}</Text>
                </Pressable>
                {/* The side menu has its own search. */}
                {wide ? null : (
                  <Pressable
                    onPress={palette.open}
                    accessibilityRole="button"
                    accessibilityLabel="Search features, recipes and settings"
                    className="h-12 w-12 rounded-full items-center justify-center active:opacity-70"
                    style={HERO_GLASS}
                  >
                    <Search size={20} color={colors.heroForeground} />
                  </Pressable>
                )}
              </View>
            </>
          }
        />
      }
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
      <View className="h-3" />
      <SyncStatusBanner />

      {loading ? (
        <HomeSkeleton />
      ) : !hasData ? (
        <Card className="mb-3">
          <ErrorState
            title="Couldn't load your meals"
            message="Your daily totals can't be shown right now. Check your connection and try again."
            onRetry={refetch}
          />
        </Card>
      ) : (
        <>
          {error && isOnline ? <RefreshNote onRetry={refetch} busy={updating} /> : null}
          {nutrientAlerts.length > 0 ? (
            <Banner
              tone="danger"
              title={`Over your limit: ${nutrientAlerts.map((n) => n.label.toLowerCase()).join(", ")}`}
              message="See which foods and what to swap"
              onPress={() => router.push("/alerts")}
            />
          ) : null}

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
              message="For accurate calorie and protein limits"
              onPress={() => router.navigate("/(tabs)/profile")}
            />
          ) : null}

          {todayMeals.length > 0 ? (
            <Card className="mb-3">
              <SectionTitle title="Today's meals" className="mb-0" />
              {todayMeals.map((meal, i) => (
                <View key={meal.id} className={i > 0 ? "border-t border-border" : ""}>
                  <MealCard meal={meal} />
                </View>
              ))}
            </Card>
          ) : null}
        </>
      )}

      {/* Only what the bottom bar does not have. The side menu lists these on a wide screen. */}
      {wide ? null : (
        <Card padded={false} className="mb-3">
          <View className="flex-row flex-wrap px-1">
            {TOOLS.map((item) => (
              <Tool key={item.href} item={item} onPress={() => go(item.href)} />
            ))}
          </View>
        </Card>
      )}

      {hasData ? <QuestList quests={quests} /> : null}

      <FluidCard
        total={fluids.total}
        goal={fluids.goal}
        count={fluids.entries.length}
        onAdd={fluids.add}
        onUndo={fluids.undo}
      />

      {tip ? (
        <Card padded={false} className="mb-3 bg-mango-soft border-mango-soft">
          <Pressable
            onPress={() => setTipOpen((o) => !o)}
            accessibilityRole="button"
            accessibilityState={{ expanded: tipOpen }}
            accessibilityHint={tipOpen ? "Hides the tip" : "Shows the tip"}
            className="px-4 py-3 active:opacity-80"
          >
            <View className="flex-row items-center mb-1">
              <Lightbulb size={20} color={colors.mango} />
              <Text className="flex-1 text-caption text-muted-foreground ml-2">Tip of the day</Text>
              {tipOpen ? <ChevronUp size={20} color={colors.mutedForeground} /> : <ChevronDown size={20} color={colors.mutedForeground} />}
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
              className="flex-row items-center min-h-touch px-4 border-t border-border active:opacity-80"
            >
              <Text className="flex-1 text-caption font-bold text-primary">All tips for you</Text>
              <ChevronRight size={18} color={colors.primary} />
            </Pressable>
          ) : null}
        </Card>
      ) : null}

    </Screen>
  );
}
