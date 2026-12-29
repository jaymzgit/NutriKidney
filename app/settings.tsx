import { useEffect, useRef, useState } from "react";
import { Alert, Pressable, ScrollView, Text } from "react-native";
import { Stack, useLocalSearchParams, useNavigation, useRouter } from "expo-router";
import { Calendar, Save } from "lucide-react-native";
import Banner from "@/components/Banner";
import Button from "@/components/Button";
import Card from "@/components/Card";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import SlowNote from "@/components/SlowNote";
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
  const navigation = useNavigation();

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

  const send = async (patch: Partial<AppUser>) => {
    setFailed("");
    setSaving(true);
    try {
      await updateProfile(patch);
      toast("Settings saved");
    } catch (e) {
      // The old values stay in use. The edits stay on screen so nothing is typed twice.
      const why = friendlyError(e);
      setFailed(`Not saved, your old answers are still in use. ${why}`);
      toast("Settings not saved", "danger", { action: { label: "Retry", onPress: () => send(patch) }, durationMs: 8000 });
    } finally {
      setSaving(false);
    }
  };

  /** Starts saving. False when an answer needs fixing first. */
  const handleSave = () => {
    const egfrOk = !egfrChanged || egfr.check();
    const diagnosisOk = !diagnosisChanged || diagnosis.check();
    if (!egfrOk || !diagnosisOk) {
      setTab("health");
      setFailed("Fix the answer marked in red, then save.");
      return false;
    }
    send({
      ...choicesToProfile(changed),
      ...(egfrChanged ? { latest_egfr: egfr.value } : null),
      ...(diagnosisChanged ? { diagnosis_date: diagnosis.value } : null),
    });
    return true;
  };

  // Leaving with unsaved answers asks first. Signing out does not.
  const leaving = useRef(false);
  const guard = dirty && !saving && !!user;
  useEffect(() => {
    if (!guard) return;
    return navigation.addListener("beforeRemove", (e) => {
      if (leaving.current) return;
      e.preventDefault();
      const leave = () => {
        leaving.current = true;
        navigation.dispatch(e.data.action);
      };
      Alert.alert("Save your changes?", "You changed some answers but have not saved them.", [
        { text: "Keep editing", style: "cancel" },
        { text: "Discard", style: "destructive", onPress: leave },
        { text: "Save", onPress: () => handleSave() && leave() },
      ]);
    });
  }); // every render, so Save sends the newest answers

  return (
    <Screen
      header={
        <>
          <Stack.Screen options={{ gestureEnabled: !guard }} />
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
        dirty ? (
          <>
            {failed && !saving ? <Banner tone="danger" message={failed} className="mb-3" /> : null}
            <Button onPress={handleSave} loading={saving} loadingLabel="Saving…" icon={Save}>
              Save changes
            </Button>
            <SlowNote active={saving} message="This is slower than usual. You can leave, saving carries on." />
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
