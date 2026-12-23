import { useCallback, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import {
  Calendar,
  Database,
  Heart,
  Leaf,
  LogOut,
  Monitor,
  Moon,
  Palette as PaletteIcon,
  Save,
  ShieldAlert,
  Stethoscope,
  Sun,
  Trash2,
  User,
  Users,
  Zap,
} from "lucide-react-native";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import Card from "@/components/Card";
import SectionTitle from "@/components/SectionTitle";
import Chip from "@/components/Chip";
import SegmentedControl from "@/components/SegmentedControl";
import TextField from "@/components/TextField";
import Button from "@/components/Button";
import ListRow from "@/components/ListRow";
import { useToast } from "@/components/Toast";
import { clearChatCache } from "@/mocks/chat";
import { useAuth } from "@/lib/AuthContext";
import { CKD_STAGE_OPTIONS as CKD_STAGES, CKD_STAGE_DESCRIPTIONS, isTreatmentStage } from "@/lib/ckdLimits";
import { stageFromEgfr } from "@/lib/egfr";
import { tokens, useTheme } from "@/lib/theme";
import type { ThemePreference } from "@/lib/theme";
import { SETTINGS_TABS } from "@/lib/appSearch";
import type { SettingsTab } from "@/lib/appSearch";

const ACTIVITY_LEVELS = [
  { value: "sedentary", label: "Sedentary" },
  { value: "light", label: "Light" },
  { value: "moderate", label: "Moderate" },
  { value: "active", label: "Active" },
];

const DIETARY_PREFERENCES = [
  { value: "none", label: "No restriction" },
  { value: "halal", label: "Halal" },
  { value: "vegetarian", label: "Vegetarian" },
  { value: "vegan", label: "Vegan" },
  { value: "pescatarian", label: "Pescatarian" },
];

const THEME_OPTIONS: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: "system", label: "Auto", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

export default function Settings() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const initialTab = SETTINGS_TABS.some((t) => t.key === params.tab) ? (params.tab as SettingsTab) : "health";
  const [tab, setTab] = useState<SettingsTab>(initialTab);

  const { user, updateProfile, logout } = useAuth();
  const { colors, preference, setPreference, textScale, setTextScale } = useTheme();
  const toast = useToast();
  const router = useRouter();

  const fromUser = useCallback(
    () => ({
      ckdStage: user?.ckd_stage ?? null,
      gender: user?.gender ?? "",
      hasDiabetes: user?.has_diabetes ?? false,
      hasHypertension: user?.has_hypertension ?? false,
      activityLevel: user?.activity_level ?? null,
      dietaryPreference: user?.dietary_preference ?? null,
      foodAllergies: user?.food_allergies ?? "",
      latestEgfr: user?.latest_egfr ? String(user.latest_egfr) : "",
      diagnosisDate: user?.diagnosis_date ?? "",
    }),
    [user]
  );
  type Form = ReturnType<typeof fromUser>;
  const [form, setForm] = useState<Form>(fromUser);
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((f) => ({ ...f, [k]: v }));
  const [saving, setSaving] = useState(false);

  // Revert unsaved changes when the screen is re-entered.
  useFocusEffect(useCallback(() => setForm(fromUser()), [fromUser]));

  const saved = fromUser();
  const dirty = (Object.keys(form) as (keyof Form)[]).some((k) => form[k] !== saved[k]);

  const handleSave = async () => {
    setSaving(true);
    try {
      await updateProfile({
        ckd_stage: form.ckdStage,
        gender: form.gender || null,
        has_diabetes: form.hasDiabetes,
        has_hypertension: form.hasHypertension,
        activity_level: form.activityLevel,
        dietary_preference: form.dietaryPreference,
        food_allergies: form.foodAllergies || null,
        latest_egfr: form.latestEgfr ? Number(form.latestEgfr) : null,
        diagnosis_date: form.diagnosisDate || null,
      });
      toast("Settings saved");
    } catch (err: any) {
      Alert.alert("Error", err?.message || "Failed to save");
    } finally {
      setSaving(false);
    }
  };

  const handleLogout = () => {
    Alert.alert("Sign out", "Are you sure?", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: () => logout() },
    ]);
  };

  const suggestedStage = form.latestEgfr ? stageFromEgfr(Number(form.latestEgfr)) : null;

  return (
    <Screen
      header={
        <>
          <ScreenHeader title="Settings" onBack={() => router.back()} />
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="-mx-4 mb-2"
            contentContainerStyle={{ paddingHorizontal: 16 }}
            accessibilityRole="tablist"
          >
            {SETTINGS_TABS.map(({ key, label, icon: Icon }) => {
              const selected = tab === key;
              return (
                <Pressable
                  key={key}
                  onPress={() => setTab(key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  className={`flex-row items-center min-h-touch px-4 mr-2 rounded-full border active:opacity-80 ${
                    selected ? "bg-primary border-primary" : "bg-card border-border"
                  }`}
                >
                  <Icon size={18} color={selected ? colors.primaryForeground : colors.mutedForeground} strokeWidth={2.25} />
                  <Text className={`text-body font-bold ml-2 ${selected ? "text-primary-foreground" : "text-foreground"}`}>
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </>
      }
      footer={
        dirty ? (
          <Button onPress={handleSave} loading={saving} icon={Save}>
            Save changes
          </Button>
        ) : undefined
      }
    >
      {tab === "health" ? (
        <>
          <Card className="mb-4">
            <SectionTitle icon={Heart} title="CKD stage" className="mb-2" />
            <View className="flex-row flex-wrap" accessibilityRole="radiogroup">
              {CKD_STAGES.map(({ value, label }) => (
                <Chip
                  key={value}
                  label={label}
                  selected={form.ckdStage === value}
                  onPress={() => set("ckdStage", value)}
                  className="min-w-[64px]"
                />
              ))}
            </View>
            {form.ckdStage && CKD_STAGE_DESCRIPTIONS[form.ckdStage] ? (
              <Text className="text-body text-muted-foreground">{CKD_STAGE_DESCRIPTIONS[form.ckdStage]}</Text>
            ) : null}
            {form.latestEgfr && suggestedStage !== form.ckdStage && !isTreatmentStage(form.ckdStage) ? (
              <Pressable
                onPress={() => set("ckdStage", stageFromEgfr(Number(form.latestEgfr)))}
                accessibilityRole="button"
                className="mt-4 bg-primary-soft border border-primary/30 rounded-sm p-4 active:opacity-80"
              >
                <Text className="text-body text-foreground">
                  Based on your eGFR of {form.latestEgfr}, your stage may be{" "}
                  <Text className="font-bold">{suggestedStage}</Text>.
                </Text>
                <Text className="text-body font-bold text-primary mt-1">Tap to use stage {suggestedStage}</Text>
              </Pressable>
            ) : null}
          </Card>

          <Card className="mb-4">
            <SectionTitle icon={Users} title="Gender" className="mb-2" />
            <View className="flex-row flex-wrap mb-4" accessibilityRole="radiogroup">
              {[
                { v: "male", label: "Male" },
                { v: "female", label: "Female" },
              ].map(({ v, label }) => (
                <Chip key={v} label={label} selected={form.gender === v} onPress={() => set("gender", v)} />
              ))}
            </View>
            <SectionTitle icon={ShieldAlert} title="Other conditions" className="mb-2" />
            <Text className="text-caption text-muted-foreground mb-2">These affect your nutrient recommendations</Text>
            <View className="flex-row flex-wrap">
              <Chip role="checkbox" label="Diabetes" selected={form.hasDiabetes} onPress={() => set("hasDiabetes", !form.hasDiabetes)} />
              <Chip
                role="checkbox"
                label="Hypertension"
                selected={form.hasHypertension}
                onPress={() => set("hasHypertension", !form.hasHypertension)}
              />
            </View>
          </Card>

          <Card className="mb-4">
            <SectionTitle icon={Stethoscope} title="Clinical info" />
            <TextField
              label="Latest eGFR (mL/min)"
              value={form.latestEgfr}
              onChangeText={(v) => set("latestEgfr", v)}
              placeholder="e.g. 45"
              keyboardType="numeric"
            />
            <TextField
              label="Diagnosis date"
              icon={Calendar}
              value={form.diagnosisDate}
              onChangeText={(v) => set("diagnosisDate", v)}
              placeholder="YYYY-MM"
              hint="Year and month, e.g. 2021-06"
              containerClassName="mb-0"
            />
          </Card>
        </>
      ) : null}

      {tab === "diet" ? (
        <>
          <Card className="mb-4">
            <SectionTitle icon={Zap} title="Activity level" className="mb-2" />
            <View className="flex-row flex-wrap" accessibilityRole="radiogroup">
              {ACTIVITY_LEVELS.map(({ value, label }) => (
                <Chip key={value} label={label} selected={form.activityLevel === value} onPress={() => set("activityLevel", value)} />
              ))}
            </View>
          </Card>

          <Card className="mb-4">
            <SectionTitle icon={Leaf} title="Dietary preference" className="mb-2" />
            <View className="flex-row flex-wrap mb-2" accessibilityRole="radiogroup">
              {DIETARY_PREFERENCES.map(({ value, label }) => (
                <Chip
                  key={value}
                  label={label}
                  selected={form.dietaryPreference === value}
                  onPress={() => set("dietaryPreference", value)}
                />
              ))}
            </View>
            <TextField
              label="Food allergies or intolerances"
              value={form.foodAllergies}
              onChangeText={(v) => set("foodAllergies", v)}
              placeholder="e.g. peanuts, shellfish, dairy"
              containerClassName="mb-0"
            />
          </Card>
        </>
      ) : null}

      {tab === "display" ? (
        <Card className="mb-4">
          <SectionTitle icon={PaletteIcon} title="Theme" className="mb-2" />
          <SegmentedControl options={THEME_OPTIONS} value={preference} onChange={setPreference} />
          <Text className="text-caption text-muted-foreground mt-2">
            {preference === "system"
              ? "Follows your phone's light or dark setting."
              : preference === "dark"
              ? "Dark background — easier on the eyes at night."
              : "Light background — best in bright rooms."}
          </Text>

          <Text className="text-caption font-bold text-muted-foreground mt-6 mb-2">Text size</Text>
          <View className="flex-row -mx-1" accessibilityRole="radiogroup">
            {tokens.textScales.map(({ value, label }, i) => {
              const selected = textScale === value;
              return (
                <Pressable
                  key={value}
                  onPress={() => setTextScale(value)}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: selected }}
                  accessibilityLabel={`${label} text`}
                  className="flex-1 px-1"
                >
                  <View
                    className={`min-h-touch rounded-sm border items-center justify-center py-2 ${
                      selected ? "border-primary bg-primary-soft" : "border-border bg-card"
                    }`}
                  >
                    <Text
                      style={{
                        fontSize: 15 + i * 4,
                        fontWeight: tokens.fontWeight.bold,
                        color: selected ? colors.primary : colors.foreground,
                      }}
                    >
                      A
                    </Text>
                  </View>
                  <Text
                    numberOfLines={1}
                    className={`text-caption text-center mt-1 ${selected ? "text-primary font-bold" : "text-muted-foreground"}`}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <View className="bg-muted rounded-sm p-4 mt-4">
            <Text className="text-body text-foreground">
              This is how text will look. Your meals, limits and results will all use this size.
            </Text>
          </View>
        </Card>
      ) : null}

      {tab === "data" ? (
        <>
          <Card className="mb-4">
            <SectionTitle icon={Database} title="Saved chat answers" className="mb-2" />
            <Text className="text-caption text-muted-foreground mb-4">
              The last 5 answers are kept on this phone so the assistant works offline.
            </Text>
            <Button
              variant="outline"
              icon={Trash2}
              onPress={() =>
                Alert.alert("Clear saved chat answers?", "Removes the last 5 answers kept for offline use.", [
                  { text: "Cancel", style: "cancel" },
                  { text: "Clear", style: "destructive", onPress: () => clearChatCache().then(() => toast("Saved chat answers cleared")) },
                ])
              }
            >
              Clear saved chat answers
            </Button>
          </Card>
          <ListRow
            icon={Stethoscope}
            title="Doctor report (PDF)"
            subtitle="Export your nutrient trends"
            onPress={() => router.navigate("/report")}
            className="mb-4"
          />
        </>
      ) : null}

      {tab === "account" ? (
        <>
          <Card className="mb-4">
            <SectionTitle icon={User} title="Signed in as" className="mb-2" />
            <Text className="text-body font-bold text-foreground">{user?.full_name || "User"}</Text>
            <Text className="text-caption text-muted-foreground">{user?.email}</Text>
          </Card>
          <Button variant="destructive-outline" icon={LogOut} onPress={handleLogout}>
            Sign out
          </Button>
        </>
      ) : null}
    </Screen>
  );
}
