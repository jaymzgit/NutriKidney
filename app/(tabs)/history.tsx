import { useMemo, useState } from "react";
import { Pressable, RefreshControl, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Camera, SearchX, Trash2, Utensils } from "lucide-react-native";
import MealHistoryItem from "@/components/MealHistoryItem";
import { METHOD_META, type Meal } from "@/components/MealCard";
import { useAuth } from "@/lib/AuthContext";
import { getLimitsForStage } from "@/lib/ckdLimits";
import type { KidneyNutrient } from "@/lib/mealTargets";
import { useMeals } from "@/lib/useMeals";
import { UNDO_MS } from "@/lib/mealsStore";
import { friendlyError } from "@/lib/api";
import { matchesSearch } from "@/lib/textMatch";
import { useOfflineSync } from "@/lib/offlineQueue";
import { useTheme } from "@/lib/theme";
import { useDebounced, useThrottled } from "@/lib/timing";
import { approx, approxNumber } from "@/lib/estimate";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import Card from "@/components/Card";
import { STATUS } from "@/components/StatusBadge";
import { levelForRatio } from "@/components/Plate";
import EmptyState from "@/components/EmptyState";
import ErrorState from "@/components/ErrorState";
import Skeleton, { Bone } from "@/components/Skeleton";
import RefreshNote from "@/components/RefreshNote";
import SearchBar from "@/components/SearchBar";
import Button from "@/components/Button";
import { useToast } from "@/components/Toast";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import SyncStatusBanner from "@/components/SyncStatusBanner";

type DayTotals = {
  calories: number;
  potassium: number;
  phosphorus: number;
  sodium: number;
  protein: number;
};

function sumDay(dayMeals: Meal[]): DayTotals {
  return dayMeals.reduce(
    (acc, m) => ({
      calories: acc.calories + (m.total_calories || 0),
      potassium: acc.potassium + (m.total_potassium || 0),
      phosphorus: acc.phosphorus + (m.total_phosphorus || 0),
      sodium: acc.sodium + (m.total_sodium || 0),
      protein: acc.protein + (m.total_protein || 0),
    }),
    { calories: 0, potassium: 0, phosphorus: 0, sodium: 0, protein: 0 },
  );
}

const nutrientInfo: { key: KidneyNutrient; limitKey: keyof DayTotals; label: string; unit: string }[] = [
  { key: "potassium", limitKey: "potassium", label: "Potassium", unit: "mg" },
  { key: "phosphorus", limitKey: "phosphorus", label: "Phosphorus", unit: "mg" },
  { key: "sodium", limitKey: "sodium", label: "Sodium", unit: "mg" },
  { key: "protein", limitKey: "protein", label: "Protein", unit: "g" },
];

/** Days shown at first and added by each "Show older days". */
const DAYS_STEP = 14;

/** Shaped like one day: heading, day total, three meals. */
function HistorySkeleton() {
  return (
    <Skeleton label="Loading your meals">
      <Bone className="h-12 w-full mb-4" />
      <Bone className="h-6 w-1/3 mb-3" />
      <View className="bg-card rounded-md border border-border p-5 mb-3">
        <Bone className="h-5 w-full mb-3" />
        <View className="flex-row flex-wrap -mx-2 -mb-2">
          {[0, 1, 2, 3].map((i) => (
            <View key={i} className="w-1/2 px-2 py-2">
              <Bone className="h-4 w-2/3" />
              <Bone className="h-5 w-1/2 mt-2" />
              <Bone className="h-2 w-full mt-2" />
            </View>
          ))}
        </View>
      </View>
      <View className="bg-card rounded-md border border-border">
        {[0, 1, 2].map((i) => (
          <View key={i} className={`flex-row items-center px-4 py-4 ${i > 0 ? "border-t border-border" : ""}`}>
            <Bone className="h-14 w-14 rounded-full" />
            <View className="flex-1 ml-4">
              <Bone className="h-5 w-2/3" />
              <Bone className="h-4 w-1/2 mt-2" />
            </View>
          </View>
        ))}
      </View>
    </Skeleton>
  );
}

export default function MealHistory() {
  const { user } = useAuth();
  const router = useRouter();
  const { colors } = useTheme();
  const toast = useToast();
  const { meals, loading, refreshing: updating, error, hasData, refetch, removeMeal } = useMeals();
  const { isOnline, pending, logMeal, removePending } = useOfflineSync();
  const [query, setQuery] = useState("");
  const [daysShown, setDaysShown] = useState(DAYS_STEP);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useThrottled(async () => {
    setRefreshing(true);
    await refetch();
    setRefreshing(false);
  }, 2000);

  /** null = not choosing. Long-press a meal, or tap Select, to start. */
  const [picked, setPicked] = useState<Set<string> | null>(null);
  const pick = (ids: string[]) => {
    setExpandedId(null);
    setPicked((now) => {
      const next = new Set(now ?? []);
      const all = ids.every((id) => next.has(id));
      ids.forEach((id) => (all ? next.delete(id) : next.add(id)));
      return next;
    });
  };

  /** Take one meal off the list. Returns the way back. */
  const takeOut = (meal: Meal) => {
    const failed = (e: unknown) =>
      toast(`Meal not deleted. ${friendlyError(e)}`, "danger", {
        action: { label: "Retry", onPress: () => handleDelete(meal) },
        durationMs: 8000,
      });

    const queued = pending.find((p) => p.clientId === meal.id);
    let undo: () => void;
    if (queued) {
      removePending(meal.id).catch(failed);
      // A new id, so it can't clash with an upload that was already under way.
      undo = () => {
        logMeal({ ...queued.payload, id: undefined }).catch(() =>
          toast("Couldn't bring the meal back. Please log it again.", "danger")
        );
      };
    } else {
      const putBack = removeMeal(meal.id, failed);
      undo = () => {
        if (!putBack()) toast("Too late to undo. The meal is already deleted.", "info");
      };
    }
    return undo;
  };

  // Meals leave the list at once. Undo replaces an "Are you sure?" question.
  const deleteMeals = (chosen: Meal[]) => {
    if (!chosen.length) return;
    setExpandedId(null);
    setPicked(null);
    const undos = chosen.map(takeOut);
    toast(chosen.length > 1 ? `${chosen.length} meals deleted` : "Meal deleted", "info", {
      action: { label: "Undo", onPress: () => undos.forEach((u) => u()) },
      durationMs: UNDO_MS,
    });
  };
  const handleDelete = (meal: Meal) => deleteMeals([meal]);

  const ckdStage = user?.ckd_stage ?? null;
  const weightKg = user?.weight_kg ?? null;
  const limits = getLimitsForStage(ckdStage, weightKg, user?.has_diabetes);

  const groupedMeals = useMemo(() => {
    const groups: { key: string; label: string; meals: Meal[]; totals: DayTotals }[] = [];
    const buckets: Record<string, Meal[]> = {};
    const order: string[] = [];

    meals.forEach((meal) => {
      const d = new Date(meal.logged_at);
      const dateStr = d.toDateString();
      if (!buckets[dateStr]) {
        buckets[dateStr] = [];
        order.push(dateStr);
      }
      buckets[dateStr].push(meal);
    });

    const today = new Date().toDateString();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const yesterdayStr = yesterday.toDateString();

    order.forEach((dateStr) => {
      const dayMeals = buckets[dateStr];
      let label: string;
      if (dateStr === today) label = "Today";
      else if (dateStr === yesterdayStr) label = "Yesterday";
      else
        label = new Date(dateStr).toLocaleDateString("en-GB", {
          weekday: "long",
          day: "numeric",
          month: "long",
          // Without the year, last December looks like this December.
          year: new Date(dateStr).getFullYear() === new Date().getFullYear() ? undefined : "numeric",
        });

      groups.push({ key: dateStr, label, meals: dayMeals, totals: sumDay(dayMeals) });
    });

    return groups;
  }, [meals]);

  const toggle = (id: string) =>
    setExpandedId((prev) => (prev === id ? null : id));

  // Search once typing pauses, so a long history stays smooth.
  const term = useDebounced(query);
  const searching = term.trim().length > 0;
  const found = useMemo(() => {
    if (!searching) return groupedMeals;
    return groupedMeals
      .map((g) => ({
        ...g,
        meals: g.meals.filter((m) =>
          matchesSearch(term, [
            g.label,
            m.notes,
            METHOD_META[m.method || ""]?.label,
            ...(m.meal_items ?? []).map((i) => i.food_name),
          ])
        ),
      }))
      .filter((g) => g.meals.length > 0);
  }, [groupedMeals, term, searching]);
  const foundCount = found.reduce((a, g) => a + g.meals.length, 0);

  return (
    <Screen
      header={
        <ScreenHeader
          title="Meal history"
          subtitle={
            !hasData || meals.length === 0
              ? undefined
              : searching
              ? `${foundCount} of ${meals.length} meals match`
              : `${meals.length} meal${meals.length > 1 ? "s" : ""} logged`
          }
          right={
            hasData && meals.length > 0 ? (
              <Button variant="ghost" size="sm" onPress={() => setPicked(picked ? null : new Set())}>
                {picked ? "Done" : "Select"}
              </Button>
            ) : undefined
          }
        />
      }
      footer={
        picked ? (
          <View className="flex-row items-center">
            <Text className="flex-1 text-body font-bold text-foreground" accessibilityLiveRegion="polite">
              {picked.size ? `${picked.size} selected` : "Tap meals to select them"}
            </Text>
            <Button
              variant="destructive-outline"
              size="sm"
              icon={Trash2}
              disabled={!picked.size}
              onPress={() => deleteMeals(meals.filter((m) => picked.has(m.id)))}
            >
              Delete
            </Button>
          </View>
        ) : undefined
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
      <MedicalDisclaimer />
      <SyncStatusBanner />
      {loading ? (
        <HistorySkeleton />
      ) : !hasData ? (
        <Card>
          <ErrorState title="Couldn't load your meals" onRetry={refetch} />
        </Card>
      ) : meals.length === 0 ? (
        <Card>
          <EmptyState
            icon={Utensils}
            title="No meals yet"
            message="Every meal you log will appear here, grouped by day, so you can spot patterns."
            action={{
              label: "Log your first meal",
              icon: Camera,
              onPress: () => router.navigate("/(tabs)/scan"),
            }}
          />
        </Card>
      ) : (
        <>
          {error && isOnline ? <RefreshNote onRetry={refetch} busy={updating} /> : null}
          <SearchBar
            value={query}
            onChangeText={(t) => {
              setQuery(t);
              setDaysShown(DAYS_STEP);
            }}
            placeholder="Search a food or day"
          />
          {found.length === 0 ? (
            <Card>
              <EmptyState
                icon={SearchX}
                title="No meals match"
                message={`Nothing in your history matches "${term.trim()}". Try one word, such as nasi or Monday.`}
                action={{ label: "Clear search", onPress: () => setQuery("") }}
              />
            </Card>
          ) : null}
          {found.slice(0, daysShown).map(({ key: dayKey, label: dateLabel, meals: dayMeals, totals }) => (
          <View key={dayKey} className="mb-6">
            <View className="flex-row items-center mb-3">
              <Text className="flex-1 text-title font-bold text-foreground" accessibilityRole="header">
                {dateLabel}
              </Text>
              {picked ? (
                <Pressable
                  onPress={() => pick(dayMeals.map((m) => m.id))}
                  accessibilityRole="button"
                  className="min-h-touch justify-center px-2 active:opacity-70"
                >
                  <Text className="text-caption font-bold text-primary">
                    {dayMeals.every((m) => picked.has(m.id)) ? "Clear day" : "Select day"}
                  </Text>
                </Pressable>
              ) : null}
            </View>

            {/* Daily nutrient summary */}
            {searching || picked ? null : (
            <Card className="mb-3">
              <View className="flex-row items-baseline justify-between mb-3">
                <Text className="text-body font-bold text-foreground">Day total</Text>
                <Text className="text-body text-foreground">
                  <Text className="font-bold">{approxNumber(totals.calories, "kcal")}</Text>
                  <Text className="text-muted-foreground"> / {limits.calories} kcal</Text>
                </Text>
              </View>
              <View className="flex-row flex-wrap -mx-2 -mb-2">
                {nutrientInfo.map(({ key, limitKey, label, unit }) => {
                  const val = totals[limitKey];
                  const lim = limits[key as keyof typeof limits] as number;
                  const ratio = lim > 0 ? val / lim : 0;
                  const pct = Math.min(ratio * 100, 100);
                  const level = levelForRatio(ratio, !ckdStage);
                  const s = STATUS[level];
                  const Icon = s.icon;
                  return (
                    <View
                      key={key}
                      className="w-1/2 px-2 py-2"
                      accessible
                      accessibilityLabel={`${label}: ${approxNumber(val, unit)} of ${lim} ${unit}. ${s.label}`}
                    >
                      <View>
                        <View className="flex-row items-center">
                          <Icon size={16} color={colors[s.fg]} />
                          <Text className="text-caption text-muted-foreground ml-1" numberOfLines={1}>
                            {label}
                          </Text>
                        </View>
                        <Text className="text-body font-bold text-foreground">
                          {approx(val, unit)}
                        </Text>
                        <View className="h-2 bg-muted rounded-full overflow-hidden mt-2">
                          <View
                            className="h-full rounded-full"
                            style={{ width: `${pct}%`, backgroundColor: colors[s.fg] }}
                          />
                        </View>
                      </View>
                    </View>
                  );
                })}
              </View>
            </Card>
            )}

            {/* Meal list */}
            <Card padded={false} className="overflow-hidden">
              {dayMeals.map((meal, idx) => (
                <View
                  key={meal.id}
                  className={idx > 0 ? "border-t border-border" : ""}
                >
                  <MealHistoryItem
                    meal={meal}
                    isExpanded={expandedId === meal.id}
                    onToggle={() => (picked ? pick([meal.id]) : toggle(meal.id))}
                    onLongPress={() => pick([meal.id])}
                    picked={picked ? picked.has(meal.id) : undefined}
                    photoUrl={meal.photo_url}
                    onDelete={() => handleDelete(meal)}
                  />
                </View>
              ))}
            </Card>
          </View>
          ))}
          {found.length > daysShown ? (
            <Button variant="outline" onPress={() => setDaysShown((n) => n + DAYS_STEP)}>
              Show older days
            </Button>
          ) : null}
        </>
      )}
    </Screen>
  );
}
