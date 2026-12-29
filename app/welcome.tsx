import { useState } from "react";
import { Text } from "react-native";
import { useRouter } from "expo-router";
import Banner from "@/components/Banner";
import Button from "@/components/Button";
import Card from "@/components/Card";
import Disclosure from "@/components/Disclosure";
import Screen from "@/components/Screen";
import SlowNote from "@/components/SlowNote";
import { useToast } from "@/components/Toast";
import { WeightField } from "@/components/profile/AboutQuestions";
import HealthQuestions from "@/components/profile/HealthQuestions";
import type { SetChoice } from "@/components/profile/HealthQuestions";
import LifestyleQuestions from "@/components/profile/LifestyleQuestions";
import { friendlyError } from "@/lib/api";
import { useAuth } from "@/lib/AuthContext";
import { parseEgfr, parseWeightKg } from "@/lib/parseInput";
import { choicesFrom, choicesToProfile } from "@/lib/profileInput";
import type { Choices } from "@/lib/profileInput";
import { useField } from "@/lib/useField";

/** Shown once to people who joined with Google, who never saw the sign-up questions. */
export default function Welcome() {
  const { user, updateProfile } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const [saved] = useState(() => choicesFrom(user?.user_metadata));
  const [edits, setEdits] = useState<Partial<Choices>>({});
  const choices = { ...saved, ...edits };
  const setChoice: SetChoice = (key, value) => setEdits((e) => ({ ...e, [key]: value }));
  const weight = useField(parseWeightKg, user?.weight_kg);
  const egfr = useField(parseEgfr, user?.latest_egfr);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  const leave = () => (router.canGoBack() ? router.back() : router.replace("/(tabs)"));

  const handleSave = async () => {
    setError("");
    if (![weight.check(), egfr.check()].every(Boolean)) {
      setError("Check the answers marked in red, or clear them.");
      return;
    }
    setSaving(true);
    try {
      await updateProfile({ ...choicesToProfile(edits), weight_kg: weight.value, latest_egfr: egfr.value });
      toast("Profile saved");
      leave();
    } catch (e) {
      setError(friendlyError(e));
      setSaving(false);
    }
  };

  return (
    <Screen
      footer={
        <>
          {error ? <Banner tone="danger" message={error} className="mb-3" /> : null}
          <Button onPress={handleSave} loading={saving} loadingLabel="Saving…">
            Save my answers
          </Button>
          <SlowNote active={saving} />
          <Button variant="ghost" onPress={leave} disabled={saving} className="mt-1">
            Not now
          </Button>
        </>
      }
    >
      <Text className="text-display font-bold text-foreground mt-6" accessibilityRole="header">
        Set up your limits
      </Text>
      <Text className="text-body text-muted-foreground mt-2 mb-6">
        Without these answers the app uses general limits. Leave blank anything you are not sure of. You can change it all
        later in Settings and Profile.
      </Text>
      <HealthQuestions choices={choices} onChange={setChoice} egfr={egfr} />
      <Card className="mb-4 pb-1">
        <WeightField field={weight} />
      </Card>
      <Disclosure title="Allergies, diet and activity" summary="Optional. Allergies are used for recipe warnings.">
        <LifestyleQuestions choices={choices} onChange={setChoice} />
      </Disclosure>
    </Screen>
  );
}
