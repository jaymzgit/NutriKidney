import { useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import type { Href } from "expo-router";
import { ChevronRight, Search, Settings as SettingsIcon } from "lucide-react-native";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import Card from "@/components/Card";
import IconButton from "@/components/IconButton";
import ListRow from "@/components/ListRow";
import EmptyState from "@/components/EmptyState";
import SearchBar from "@/components/SearchBar";
import BodyStats from "@/components/BodyStats";
import KidneyPlanSummary from "@/components/KidneyPlanSummary";
import ProfileHero from "@/components/ProfileHero";
import SectionDivider from "@/components/SectionDivider";
import WeightHistoryCard from "@/components/profile/WeightHistoryCard";
import { THEME_OPTIONS } from "@/components/settings/DisplaySettings";
import { useAuth } from "@/lib/AuthContext";
import { getLimitsForStage, stageLabel } from "@/lib/ckdLimits";
import { levelFor, totalXp } from "@/lib/gamification";
import { useMeals } from "@/lib/useMeals";
import { SETTINGS_TABS, searchApp } from "@/lib/appSearch";
import type { SettingsTab } from "@/lib/appSearch";
import { ACTIVITY_LEVELS, DIETARY_PREFERENCES, choicesFrom, labelOf } from "@/lib/profileInput";
import { tokens, useTheme } from "@/lib/theme";
import { useBodyStats } from "@/lib/useBodyStats";

export default function Profile() {
  const { user } = useAuth();
  const { colors, preference, textScale } = useTheme();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const body = useBodyStats();

  const initial = user?.full_name?.[0]?.toUpperCase() || user?.email?.[0]?.toUpperCase() || "?";

  const { meals, hasData, error } = useMeals();
  const savedStage = user?.ckd_stage ?? null;
  const xp = useMemo(
    () => totalXp(meals, getLimitsForStage(savedStage, user?.weight_kg, user?.has_diabetes), !!savedStage),
    [meals, savedStage, user?.weight_kg, user?.has_diabetes]
  );
  const lvl = levelFor(xp);

  // What is set now, so nobody has to open a page to check it.
  const choices = choicesFrom(user?.user_metadata);
  const answer = (v: boolean | null) => (v == null ? "not answered" : v ? "yes" : "no");
  const current: Partial<Record<SettingsTab, string>> = {
    health: [
      stageLabel(savedStage).replace(/^./, (c) => c.toUpperCase()),
      `Diabetes: ${answer(choices.hasDiabetes)}`,
      `High blood pressure: ${answer(choices.hasHypertension)}`,
      `eGFR: ${user?.latest_egfr ?? "not set"}`,
    ].join(" · "),
    diet: [
      labelOf(DIETARY_PREFERENCES, choices.dietaryPreference) ?? "No food preference set",
      `Activity: ${labelOf(ACTIVITY_LEVELS, choices.activityLevel)?.toLowerCase() ?? "not set"}`,
      `Allergies: ${choices.foodAllergies || "none entered"}`,
    ].join(" · "),
    display: `Theme: ${labelOf(THEME_OPTIONS, preference)} · Text: ${labelOf(tokens.textScales, textScale)}`,
    account: user?.email,
  };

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
            levelStatus={hasData ? "ready" : error ? "error" : "loading"}
            onPressLevel={() => router.navigate("/achievements")}
          />

          <SectionDivider label="Body" />
          <BodyStats values={body.values} onChange={(k, v, now) => body.change({ [k]: v }, now)} saving={body.saving} />
          <WeightHistoryCard
            weight={body.values.weight}
            history={body.history}
            failed={body.historyFailed}
            onRetry={body.loadHistory}
            onDelete={body.deleteEntry}
          />

          <SectionDivider label="My plan" />
          <KidneyPlanSummary />

          <SectionDivider label="Settings" />
          <Card padded={false} className="mb-4 overflow-hidden">
            {SETTINGS_TABS.map(({ key, label, subtitle, icon: Icon }, i) => (
              <Pressable
                key={key}
                onPress={() => router.navigate(`/settings?tab=${key}` as Href)}
                accessibilityRole="button"
                accessibilityLabel={`${label}. ${current[key] ?? subtitle}`}
                className={`flex-row items-center px-4 py-3 active:bg-muted ${i > 0 ? "border-t border-border" : ""}`}
              >
                <Icon size={20} color={colors.primary} />
                <View className="flex-1 ml-3">
                  <Text className="text-body font-bold text-foreground">{label}</Text>
                  <Text className="text-caption text-muted-foreground">{current[key] ?? subtitle}</Text>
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
