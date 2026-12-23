import { useMemo } from "react";
import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Lightbulb } from "lucide-react-native";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import Card from "@/components/Card";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/AuthContext";
import { useMeals } from "@/lib/useMeals";
import { getLimitsForStage, stageLabel } from "@/lib/ckdLimits";
import { getRecommendations, type TipTopic } from "@/lib/recommendations";
import References from "@/components/References";

const TOPIC: Record<TipTopic, { label: string; bg: string; text: string }> = {
  sodium: { label: "Sodium", bg: "bg-sodium-soft", text: "text-sodium" },
  potassium: { label: "Potassium", bg: "bg-potassium-soft", text: "text-potassium" },
  phosphorus: { label: "Phosphorus", bg: "bg-phosphorus-soft", text: "text-phosphorus" },
  protein: { label: "Protein", bg: "bg-protein-soft", text: "text-protein" },
  fluid: { label: "Fluids", bg: "bg-fluid-soft", text: "text-fluid" },
  heart: { label: "Heart health", bg: "bg-danger-soft", text: "text-danger" },
  diabetes: { label: "Diabetes", bg: "bg-gold-soft", text: "text-gold" },
};

export default function Tips() {
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { meals } = useMeals();

  const limits = getLimitsForStage(user?.ckd_stage, user?.weight_kg);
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

  const renderTip = (t: (typeof tips)[number]) => {
    const topic = TOPIC[t.topic];
    return (
      <Card key={t.id} className="mb-3">
        <View className={`self-start rounded-full px-3 py-1 mb-2 ${topic.bg}`}>
          <Text className={`text-caption font-bold ${topic.text}`}>{topic.label}</Text>
        </View>
        <Text className="text-body font-bold text-foreground">{t.title}</Text>
        <Text className="text-body text-foreground mt-1">{t.body}</Text>
        {t.reason ? (
          <View className="flex-row bg-gold-soft rounded-sm p-3 mt-3">
            <Lightbulb size={18} color={colors.gold} />
            <Text className="flex-1 ml-2 text-caption text-foreground">Why you're seeing this: {t.reason}</Text>
          </View>
        ) : null}
        <Text className="text-caption text-muted-foreground mt-2">Source: {t.source}</Text>
      </Card>
    );
  };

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

      {forYou.length > 0 ? (
        <>
          <Text className="text-title font-bold text-foreground mb-3" accessibilityRole="header">
            Picked for you
          </Text>
          {forYou.map(renderTip)}
        </>
      ) : null}

      <Text className="text-title font-bold text-foreground mb-3 mt-2" accessibilityRole="header">
        Everyday kidney tips
      </Text>
      {general.map(renderTip)}

      <References defaultOpen />
    </Screen>
  );
}
