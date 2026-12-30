import { useMemo } from "react";
import { Text } from "react-native";
import { useRouter } from "expo-router";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import Card from "@/components/Card";
import Disclosure from "@/components/Disclosure";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import RefreshNote from "@/components/RefreshNote";
import { useAuth } from "@/lib/AuthContext";
import { useMeals } from "@/lib/useMeals";
import { getLimitsForStage, stageLabel } from "@/lib/ckdLimits";
import { getRecommendations, type TipTopic } from "@/lib/recommendations";
import References from "@/components/References";

const TOPIC: Record<TipTopic, string> = {
  sodium: "Sodium",
  potassium: "Potassium",
  phosphorus: "Phosphorus",
  protein: "Protein",
  fluid: "Fluids",
  heart: "Heart health",
  diabetes: "Diabetes",
};

export default function Tips() {
  const router = useRouter();
  const { user } = useAuth();
  const { meals, refreshing, error, hasData, refetch } = useMeals();

  const limits = getLimitsForStage(user?.ckd_stage, user?.weight_kg, user?.has_diabetes);
  const today = useMemo(() => {
    const d = new Date().toDateString();
    return meals
      .filter((m) => new Date(m.logged_at).toDateString() === d)
      .reduce(
        (a, m) => ({
          sodium: a.sodium + (m.total_sodium || 0),
          potassium: a.potassium + (m.total_potassium || 0),
          phosphorus: a.phosphorus + (m.total_phosphorus || 0),
          protein: a.protein + (m.total_protein || 0),
        }),
        { sodium: 0, potassium: 0, phosphorus: 0, protein: 0 }
      );
  }, [meals]);

  const tips = getRecommendations({
    stage: user?.ckd_stage ?? null,
    hasDiabetes: user?.has_diabetes,
    hasHypertension: user?.has_hypertension,
    egfr: user?.latest_egfr ?? null,
    today,
    limits,
  });
  const forYou = tips.filter((t) => t.reason);
  const general = tips.filter((t) => !t.reason);

  // Titles first, so the whole list can be scanned. Tap one for the detail.
  const list = (all: typeof tips) => (
    <Card padded={false} className="mb-3 px-4">
      {all.map((t, i) => (
        <Disclosure
          key={t.id}
          title={t.title}
          summary={TOPIC[t.topic]}
          className={i > 0 ? "border-t border-border" : ""}
        >
          <Text className="text-body text-foreground">{t.body}</Text>
          {t.reason ? <Text className="text-caption font-bold text-foreground mt-1">Why for you: {t.reason}</Text> : null}
          <Text className="text-caption text-muted-foreground mt-1">Source: {t.source}</Text>
        </Disclosure>
      ))}
    </Card>
  );

  return (
    <Screen
      header={
        <ScreenHeader
          title="Diet tips for you"
          subtitle={user?.ckd_stage ? `Chosen for ${stageLabel(user.ckd_stage)}` : "Set your CKD stage for personal tips"}
          onBack={() => router.back()}
        />
      }
    >
      <MedicalDisclaimer />
      {error && hasData ? <RefreshNote onRetry={refetch} busy={refreshing} /> : null}

      {forYou.length > 0 ? (
        <>
          <Text className="text-title font-bold text-foreground mb-2" accessibilityRole="header">
            Picked for you
          </Text>
          {list(forYou)}
        </>
      ) : null}

      <Text className="text-title font-bold text-foreground mb-2 mt-1" accessibilityRole="header">
        Everyday kidney tips
      </Text>
      {list(general)}

      <References />
    </Screen>
  );
}
