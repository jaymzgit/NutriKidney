import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text } from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { Calendar, RefreshCw } from "lucide-react-native";
import Banner from "@/components/Banner";
import Button from "@/components/Button";
import Card from "@/components/Card";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import TextField from "@/components/TextField";
import { useToast } from "@/components/Toast";
import ChoiceField from "@/components/profile/ChoiceField";
import HealthQuestions from "@/components/profile/HealthQuestions";
import type { SetChoice } from "@/components/profile/HealthQuestions";
import LifestyleQuestions from "@/components/profile/LifestyleQuestions";
import AccountSettings from "@/components/settings/AccountSettings";
import DataSettings from "@/components/settings/DataSettings";
import DisplaySettings from "@/components/settings/DisplaySettings";
import { friendlyError } from "@/lib/api";
import { SETTINGS_TABS } from "@/lib/appSearch";
import type { SettingsTab } from "@/lib/appSearch";
import { useAuth } from "@/lib/AuthContext";
import type { AppUser } from "@/lib/AuthContext";
import { parseEgfr } from "@/lib/parseInput";
import { GENDERS, choicesFrom, choicesToProfile, parseMonthYear } from "@/lib/profileInput";
import type { Choices } from "@/lib/profileInput";
import { useTheme } from "@/lib/theme";
import { useField } from "@/lib/useField";

export default function Settings() {
  const params = useLocalSearchParams<{ tab?: string }>();
  const initialTab = SETTINGS_TABS.some((t) => t.key === params.tab) ? (params.tab as SettingsTab) : "health";
  const [tab, setTab] = useState<SettingsTab>(initialTab);

  const { user, updateProfile } = useAuth();
  const { colors } = useTheme();
  const toast = useToast();
  const router = useRouter();

  // Only the differences are kept, so a background session refresh cannot wipe what the user is typing.
  const [edits, setEdits] = useState<Partial<Choices>>({});
  const saved = choicesFrom(user?.user_metadata);
  const choices: Choices = { ...saved, ...edits };
  const setChoice: SetChoice = (key, value) => setEdits((e) => ({ ...e, [key]: value }));

  const egfr = useField(parseEgfr, user?.latest_egfr);
  const diagnosis = useField(parseMonthYear, user?.diagnosis_date);
  const egfrChanged = egfr.valid ? egfr.value !== (user?.latest_egfr ?? null) : true;
  // Older entries may be free text: untouched ones are left alone.
  const diagnosisChanged =
    diagnosis.text.trim() !== (user?.diagnosis_date ?? "") &&
    !(diagnosis.valid && diagnosis.value === (user?.diagnosis_date ?? null));

  const changed = Object.fromEntries(
    (Object.keys(edits) as (keyof Choices)[]).filter((k) => edits[k] !== saved[k]).map((k) => [k, edits[k]])
  ) as Partial<Choices>;
  const dirty = Object.keys(changed).length > 0 || egfrChanged || diagnosisChanged;

  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState("");

  const patch: Partial<AppUser> = {
    ...choicesToProfile(changed),
    ...(egfrChanged && egfr.valid ? { latest_egfr: egfr.value } : null),
    ...(diagnosisChanged && diagnosis.valid ? { diagnosis_date: diagnosis.value } : null),
  };
  const wrong = (egfrChanged && !egfr.valid) || (diagnosisChanged && !diagnosis.valid);

  // Saves run one after another, so a slow old one cannot overwrite a new one.
  const queue = useRef<Promise<void>>(Promise.resolve());
  const send = (next: Partial<AppUser>) => {
    const before = Object.fromEntries(Object.keys(next).map((k) => [k, user?.[k as keyof AppUser] ?? null])) as Partial<AppUser>;
    const limitsChanged = "ckd_stage" in next || "has_diabetes" in next;
    setSaving(true);
    queue.current = queue.current.then(async () => {
      try {
        await updateProfile(next);
        setFailed("");
        // These two change the daily limits, so say so and offer the way back.
        if (limitsChanged)
          toast("Saved. Your daily limits now follow this answer.", "success", {
            action: { label: "Undo", onPress: () => { setEdits({}); send(before); } },
            durationMs: 6000,
          });
      } catch (e) {
        // The old values stay in use. The edits stay on screen so nothing is typed twice.
        setFailed(`Not saved, your old answers are still in use. ${friendlyError(e)}`);
      } finally {
        setSaving(false);
      }
    });
  };

  // Autosave: one second after the last change, and at once when leaving.
  const newest = useRef({ patch, send });
  newest.current = { patch, send };
  const pendingKey = JSON.stringify(patch);
  useEffect(() => {
    if (pendingKey === "{}") return;
    const t = setTimeout(() => newest.current.send(newest.current.patch), 1000);
    return () => clearTimeout(t);
  }, [pendingKey]);
  useEffect(
    () => () => {
      const { patch: last, send: sendLast } = newest.current;
      if (Object.keys(last).length) sendLast(last);
    },
    []
  );

  return (
    <Screen
      header={
        <>
          <ScreenHeader
            title="Settings"
            subtitle={saving ? "Saving…" : wrong ? "Fix the answer in red to save it" : failed ? "Not saved" : dirty ? "Editing" : "Changes save by themselves"}
            onBack={() => router.back()}
          />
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
                  className={`flex-row items-center min-h-touch px-4 mr-2 rounded-sm border active:opacity-80 ${
                    selected ? "bg-primary border-primary" : "bg-card border-border"
                  }`}
                >
                  <Icon size={18} color={selected ? colors.primaryForeground : colors.mutedForeground} />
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
        failed && dirty ? (
          <>
            <Banner tone="danger" message={failed} className="mb-3" />
            <Button onPress={() => send(patch)} loading={saving} loadingLabel="Saving…" icon={RefreshCw}>
              Try again
            </Button>
          </>
        ) : undefined
      }
    >
      {tab === "health" ? (
        <>
          <HealthQuestions choices={choices} onChange={setChoice} egfr={egfr} />
          <Card className="mb-4">
            <TextField
              label="Diagnosis date (optional)"
              icon={Calendar}
              placeholder="e.g. 06/2021"
              hint="Month and year. Kept in your profile. It does not change your limits."
              {...diagnosis.props}
            />
            <ChoiceField
              label="Gender"
              why="Kept in your profile. It does not change your limits."
              options={GENDERS}
              value={choices.gender}
              onChange={(v) => setChoice("gender", v)}
              className="mt-2"
            />
          </Card>
        </>
      ) : null}
      {tab === "diet" ? <LifestyleQuestions choices={choices} onChange={setChoice} /> : null}
      {tab === "display" ? <DisplaySettings /> : null}
      {tab === "data" ? <DataSettings /> : null}
      {tab === "account" ? <AccountSettings /> : null}
    </Screen>
  );
}
