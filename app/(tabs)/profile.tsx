import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import type { Href } from "expo-router";
import Svg, {
  Circle as SvgCircle,
  G,
  Line as SvgLine,
  Path,
  Text as SvgText,
} from "react-native-svg";
import { ChevronRight, Scale, Search, Settings as SettingsIcon } from "lucide-react-native";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import Card from "@/components/Card";
import SectionTitle from "@/components/SectionTitle";
import IconButton from "@/components/IconButton";
import ListRow from "@/components/ListRow";
import EmptyState from "@/components/EmptyState";
import SearchBar from "@/components/SearchBar";
import BodyStats from "@/components/BodyStats";
import KidneyPlanSummary from "@/components/KidneyPlanSummary";
import ProfileHero from "@/components/ProfileHero";
import SectionDivider from "@/components/SectionDivider";
import { useAuth } from "@/lib/AuthContext";
import { getLimitsForStage, stageLabel } from "@/lib/ckdLimits";
import { levelFor, totalXp } from "@/lib/gamification";
import { useMeals } from "@/lib/useMeals";
import { SETTINGS_TABS, searchApp } from "@/lib/appSearch";
import { supabase } from "@/lib/supabase";
import { tokens, useTheme } from "@/lib/theme";
import type { Palette } from "@/lib/theme";

type WeightEntry = { id: string; weight_kg: number; recorded_at: string };

function fmtDate(d: string) {
  return new Date(d).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/* ── Weight chart (SVG) ────────────────────────────── */

function WeightChart({
  data,
  width,
  colors,
  textScale,
  onPointPress,
}: {
  data: WeightEntry[];
  width: number;
  colors: Palette;
  textScale: number;
  onPointPress: (entry: WeightEntry) => void;
}) {
  if (data.length < 2) {
    return (
      <View className="items-center py-6">
        <Scale size={28} color={colors.mutedForeground} />
        <Text className="text-body text-muted-foreground mt-2 text-center">
          {data.length === 0
            ? "No weight data yet. Change your weight below to start tracking."
            : "Log your weight again to see a trend."}
        </Text>
      </View>
    );
  }

  const H = 200;
  const LABEL = (tokens.fontSize.caption[0] - 2) * textScale;
  const PAD = { top: 16, right: 16, bottom: 28, left: 40 };
  const cw = width - PAD.left - PAD.right;
  const ch = H - PAD.top - PAD.bottom;

  const weights = data.map((d) => d.weight_kg);
  const minW = Math.floor(Math.min(...weights) - 1);
  const maxW = Math.ceil(Math.max(...weights) + 1);
  const range = maxW - minW || 1;

  const points = data.map((d, i) => ({
    x: PAD.left + (i / (data.length - 1)) * cw,
    y: PAD.top + ch - ((d.weight_kg - minW) / range) * ch,
  }));

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");
  const areaPath = `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(PAD.top + ch).toFixed(1)} L ${points[0].x.toFixed(1)} ${(PAD.top + ch).toFixed(1)} Z`;

  const gridCount = 4;
  const maxXLabels = 4;
  const xInterval = Math.max(1, Math.ceil(data.length / maxXLabels));

  return (
    <Svg width={width} height={H}>
      {/* Grid + Y labels */}
      {Array.from({ length: gridCount + 1 }).map((_, i) => {
        const t = i / gridCount;
        const y = PAD.top + ch - t * ch;
        const val = (minW + t * range).toFixed(0);
        return (
          <G key={`g${i}`}>
            <SvgLine x1={PAD.left} y1={y} x2={width - PAD.right} y2={y} stroke={colors.border} strokeWidth={1} />
            <SvgText x={PAD.left - 8} y={y + 4} fontSize={LABEL} fill={colors.mutedForeground} textAnchor="end" fontFamily={tokens.font.normal}>
              {val}
            </SvgText>
          </G>
        );
      })}
      {/* Area fill */}
      <Path d={areaPath} fill={colors.primary} fillOpacity={0.08} />
      {/* Line */}
      <Path d={linePath} fill="none" stroke={colors.primary} strokeWidth={3} strokeLinejoin="round" />
      {/* Dots — wide transparent hit area + visible inner dot */}
      {points.map((p, i) => (
        <G key={`d${i}`}>
          <SvgCircle cx={p.x} cy={p.y} r={22} fill="transparent" onPress={() => onPointPress(data[i])} />
          <SvgCircle
            cx={p.x}
            cy={p.y}
            r={6}
            fill={colors.primary}
            stroke={colors.card}
            strokeWidth={2}
            onPress={() => onPointPress(data[i])}
          />
        </G>
      ))}
      {/* X labels */}
      {data.map((d, i) => {
        const last = i === data.length - 1;
        // The newest date always shows; drop a regular one that would collide with it.
        if (!last && (i % xInterval !== 0 || data.length - 1 - i < xInterval)) return null;
        const label = new Date(d.recorded_at).toLocaleDateString("en-GB", {
          day: "numeric",
          month: "short",
        });
        return (
          <SvgText key={`x${i}`} x={last ? width : points[i].x} y={H - 6} fontSize={LABEL} fill={colors.mutedForeground} textAnchor={last ? "end" : "middle"} fontFamily={tokens.font.normal}>
            {label}
          </SvgText>
        );
      })}
    </Svg>
  );
}

/* ── Profile screen ────────────────────────────────── */

export default function Profile() {
  const { user, updateProfile } = useAuth();
  const { colors, textScale } = useTheme();
  const router = useRouter();

  const [weight, setWeight] = useState(user?.weight_kg ? String(user.weight_kg) : "");
  const [height, setHeight] = useState(user?.height_cm ? String(user.height_cm) : "");
  const [age, setAge] = useState(user?.age ? String(user.age) : "");
  const [query, setQuery] = useState("");
  const [weightHistory, setWeightHistory] = useState<WeightEntry[]>([]);
  const [chartWidth, setChartWidth] = useState(0);
  const [autoSaving, setAutoSaving] = useState(false);
  const autoSaveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const lastSavedBasics = useRef<{ w: string; h: string; a: string } | null>(
    null
  );
  // One-shot guard: set right before a programmatic weight change (deleting
  // the latest history point) so the autosave effect doesn't re-insert a
  // duplicate weight_history row for the value that code just wrote.
  const suppressHistoryInsert = useRef(false);

  // Returns entries ascending (oldest first) so callers can read the latest
  // one after a mutation. Fetches newest-first, then reverses: with >60
  // entries, the old ascending+limit kept the OLDEST 60 and the chart
  // silently dropped recent weights.
  const fetchWeightHistory = useCallback(async (): Promise<WeightEntry[]> => {
    if (!user) return [];
    const { data } = await supabase
      .from("weight_history")
      .select("id, weight_kg, recorded_at")
      .eq("user_id", user.id)
      .order("recorded_at", { ascending: false })
      .limit(60);
    const entries: WeightEntry[] = data ? [...data].reverse() : [];
    setWeightHistory(entries);
    return entries;
  }, [user]);

  // Reset form to user values on focus (reverts unsaved changes on re-enter)
  useFocusEffect(
    useCallback(() => {
      if (user) {
        setWeight(user.weight_kg ? String(user.weight_kg) : "");
        setHeight(user.height_cm ? String(user.height_cm) : "");
        setAge(user.age ? String(user.age) : "");
      }
      fetchWeightHistory();
    }, [user, fetchWeightHistory])
  );

  // Auto-save weight/height/age (debounced 800ms after last change)
  useEffect(() => {
    if (!user) return;
    // One-shot: consumed on every run so a programmatic weight change (see
    // handleDeleteWeight) suppresses exactly one history insert, then clears.
    const suppressed = suppressHistoryInsert.current;
    suppressHistoryInsert.current = false;
    const key = { w: weight, h: height, a: age };
    // Skip initial sync from user values
    if (lastSavedBasics.current === null) {
      lastSavedBasics.current = key;
      return;
    }
    // No-op if unchanged
    if (
      lastSavedBasics.current.w === weight &&
      lastSavedBasics.current.h === height &&
      lastSavedBasics.current.a === age
    ) {
      return;
    }

    if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    autoSaveTimer.current = setTimeout(async () => {
      setAutoSaving(true);
      try {
        const prevW = lastSavedBasics.current?.w;
        await updateProfile({
          weight_kg: weight ? Number(weight) : null,
          height_cm: height ? Number(height) : null,
          age: age ? Number(age) : null,
        });
        // Record weight_history only if weight actually changed (and this
        // change wasn't initiated by the delete handler). One row per day
        // (unique user_id + recorded_at), so a later change today updates it —
        // a plain insert failed the unique constraint and the chart froze.
        if (weight && weight !== prevW && !suppressed) {
          const d = new Date();
          const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
          const { error: whErr } = await supabase
            .from("weight_history")
            .upsert(
              { user_id: user.id, weight_kg: Number(weight), recorded_at: today },
              { onConflict: "user_id,recorded_at" }
            );
          if (!whErr) await fetchWeightHistory();
          else console.log("[weight_history] save failed:", whErr.message);
        }
        lastSavedBasics.current = key;
      } catch (e: any) {
        console.log("[autosave] failed:", e?.message);
      } finally {
        setAutoSaving(false);
      }
    }, 800);

    return () => {
      if (autoSaveTimer.current) clearTimeout(autoSaveTimer.current);
    };
  }, [weight, height, age, user, updateProfile, fetchWeightHistory]);

  const handleDeleteWeight = useCallback(
    (entry: WeightEntry) => {
      if (!user) return;
      Alert.alert(
        "Delete weight entry?",
        `${entry.weight_kg} kg on ${fmtDate(entry.recorded_at)}`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: "Delete",
            style: "destructive",
            onPress: async () => {
              const ts = (s: string) => new Date(s).getTime();
              // Deleting a point that isn't the newest only changes the chart.
              const wasLatest = !weightHistory.some(
                (e) => ts(e.recorded_at) > ts(entry.recorded_at)
              );

              const { error } = await supabase
                .from("weight_history")
                .delete()
                .eq("id", entry.id);
              if (error) {
                Alert.alert("Error", error.message);
                return;
              }
              const remaining = await fetchWeightHistory();
              if (!wasLatest) return;

              // The newest point is gone — fall the profile weight back to the
              // new newest entry (or clear it when history is now empty),
              // otherwise the dashboard keeps using the deleted value.
              const newLatest = remaining[remaining.length - 1] ?? null;
              const nextW = newLatest ? String(newLatest.weight_kg) : "";

              // Drop any pending autosave — it captured the old weight and
              // would write it straight back.
              if (autoSaveTimer.current) {
                clearTimeout(autoSaveTimer.current);
                autoSaveTimer.current = null;
              }

              // Sync the autosave baseline + suppress the history insert so
              // the autosave effect doesn't re-create the deleted row.
              suppressHistoryInsert.current = true;
              lastSavedBasics.current = { w: nextW, h: height, a: age };

              setWeight(nextW);
              try {
                // Include height/age: clearing the pending timer above would
                // otherwise drop an in-flight edit to those fields.
                await updateProfile({
                  weight_kg: newLatest ? newLatest.weight_kg : null,
                  height_cm: height ? Number(height) : null,
                  age: age ? Number(age) : null,
                });
              } catch (e: any) {
                console.log(
                  "[weight_history] profile sync after delete failed:",
                  e?.message
                );
              }
            },
          },
        ]
      );
    },
    [user, weightHistory, fetchWeightHistory, height, age, updateProfile]
  );

  const initial = user?.full_name?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || "?";

  const { meals } = useMeals();
  const savedStage = user?.ckd_stage ?? null;
  const xp = useMemo(
    () => totalXp(meals, getLimitsForStage(savedStage, user?.weight_kg, user?.has_diabetes), !!savedStage),
    [meals, savedStage, user?.weight_kg, user?.has_diabetes]
  );
  const lvl = levelFor(xp);

  // Weight delta from previous entry
  const weightDelta =
    weightHistory.length >= 2
      ? weightHistory[weightHistory.length - 1].weight_kg -
        weightHistory[weightHistory.length - 2].weight_kg
      : null;

  const results = searchApp(query);

  return (
    <Screen
      header={
        <>
          <ScreenHeader
            title="Profile"
            right={
              <IconButton icon={SettingsIcon} accessibilityLabel="Settings" onPress={() => router.navigate("/settings")} />
            }
          />
          <SearchBar value={query} onChangeText={setQuery} placeholder="Search features and settings" className="mb-3" />
        </>
      }
    >
      {query.trim() ? (
        results.length ? (
          results.map((item) => (
            <ListRow
              key={item.title}
              icon={item.icon}
              title={item.title}
              subtitle={item.subtitle}
              onPress={() => {
                setQuery("");
                router.push(item.href as Href);
              }}
              className="mb-2"
            />
          ))
        ) : (
          <EmptyState icon={Search} title="Nothing found" message="Try another word, like “recipe”, “dark mode” or “stage”." />
        )
      ) : (
        <>
          <ProfileHero
            initial={initial}
            name={user?.full_name || "User"}
            email={user?.email}
            stage={stageLabel(savedStage)}
            level={lvl.level}
            levelName={lvl.name}
            xp={xp}
            xpFloor={lvl.current}
            xpNext={lvl.next}
            onPressLevel={() => router.navigate("/achievements")}
          />

          <SectionDivider label="Body" />
          <BodyStats
            values={{ weight, height, age }}
            onChange={(k, v) => (k === "weight" ? setWeight(v) : k === "height" ? setHeight(v) : setAge(v))}
            saving={autoSaving}
          />

          {/* Weight History Graph */}
          <Card className="mb-4">
            <SectionTitle title="Weight history" />
            {weight ? (
              <View className="flex-row items-baseline mb-2">
                <Text className="text-display font-bold text-foreground">{weight}</Text>
                <Text className="text-body text-muted-foreground ml-1">kg</Text>
                {weightDelta != null && weightDelta !== 0 && (
                  <Text
                    className="text-caption text-muted-foreground ml-3"
                  >
                    {weightDelta > 0 ? "+" : "−"}
                    {Math.abs(weightDelta).toFixed(1)} kg since last entry
                  </Text>
                )}
              </View>
            ) : null}
            <View onLayout={(e) => setChartWidth(e.nativeEvent.layout.width)}>
              {chartWidth > 0 && (
                <WeightChart
                  data={weightHistory}
                  width={chartWidth}
                  colors={colors}
                  textScale={textScale}
                  onPointPress={handleDeleteWeight}
                />
              )}
              {weightHistory.length >= 2 && (
                <Text className="text-caption text-muted-foreground text-center mt-2">
                  Tap a point to delete that entry
                </Text>
              )}
            </View>
          </Card>

          <SectionDivider label="My plan" />
          <KidneyPlanSummary />

          <SectionDivider label="Settings" />
          <Card padded={false} className="mb-4 overflow-hidden">
            {SETTINGS_TABS.map(({ key, label, subtitle, icon: Icon }, i) => (
              <Pressable
                key={key}
                onPress={() => router.navigate(`/settings?tab=${key}` as Href)}
                accessibilityRole="button"
                accessibilityLabel={`${label}. ${subtitle}`}
                className={`flex-row items-center px-4 py-3 active:bg-muted ${i > 0 ? "border-t border-border" : ""}`}
              >
                <Icon size={20} color={colors.primary} />
                <View className="flex-1 ml-3">
                  <Text className="text-body font-bold text-foreground">{label}</Text>
                  <Text className="text-caption text-muted-foreground">{subtitle}</Text>
                </View>
                <ChevronRight size={20} color={colors.mutedForeground} />
              </Pressable>
            ))}
          </Card>
        </>
      )}
    </Screen>
  );
}
