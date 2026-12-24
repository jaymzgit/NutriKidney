import { Text } from "react-native";
import { useRouter } from "expo-router";
import { CheckCircle2, Heart, Home } from "lucide-react-native";
import NutrientAlert from "@/components/NutrientAlert";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import EmptyState from "@/components/EmptyState";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import { useNutrientAlerts } from "@/lib/useNutrientAlerts";
import References from "@/components/References";

export default function AlertsScreen() {
  const { nutrientAlerts, ckdStage } = useNutrientAlerts();
  const router = useRouter();

  return (
    <Screen header={<ScreenHeader title="Nutrient alerts" onBack={() => router.back()} />}>
      <MedicalDisclaimer />
      {!ckdStage ? (
        <EmptyState
          icon={Heart}
          title="Set your CKD stage first"
          message="Alerts compare what you eat with limits for your kidney stage."
          action={{
            label: "Open settings",
            onPress: () => router.navigate("/settings?tab=health"),
          }}
        />
      ) : nutrientAlerts.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="All within your limits"
          message="No nutrient is over its limit today."
          action={{ label: "Back to Home", icon: Home, onPress: () => router.back() }}
        />
      ) : (
        <>
          <Text className="text-body text-muted-foreground mb-4">
            You've gone over {nutrientAlerts.length === 1 ? "one limit" : `${nutrientAlerts.length} limits`}{" "}
            today. Try to eat lighter for the rest of the day, and see the swaps below.
          </Text>
          {nutrientAlerts.map((alert) => (
            <NutrientAlert key={alert.key} alert={alert} />
          ))}
        </>
      )}
      <References keys={["Haron 2022", "MDA Renal", "MOH CPG 2018", "KDIGO 2024", "KDOQI 2020", "NIDDK"]} note="Limits and swap ideas follow these guidelines." />
    </Screen>
  );
}
