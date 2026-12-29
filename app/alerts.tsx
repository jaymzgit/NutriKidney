import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { Camera, CheckCircle2, Heart, Home, Utensils } from "lucide-react-native";
import NutrientAlert from "@/components/NutrientAlert";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import EmptyState from "@/components/EmptyState";
import Card from "@/components/Card";
import Skeleton, { Bone } from "@/components/Skeleton";
import ErrorState from "@/components/ErrorState";
import RefreshNote from "@/components/RefreshNote";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import { useNutrientAlerts } from "@/lib/useNutrientAlerts";
import { useMeals } from "@/lib/useMeals";
import References from "@/components/References";

export default function AlertsScreen() {
  const { nutrientAlerts, ckdStage } = useNutrientAlerts();
  const { meals, loading, refreshing, error, hasData, refetch } = useMeals();
  const router = useRouter();
  const today = new Date().toDateString();
  const loggedToday = meals.some((m) => new Date(m.logged_at).toDateString() === today);

  return (
    <Screen header={<ScreenHeader title="Nutrient alerts" onBack={() => router.back()} />}>
      <MedicalDisclaimer />
      {ckdStage && hasData && error ? <RefreshNote onRetry={refetch} busy={refreshing} /> : null}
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
      ) : loading ? (
        <Skeleton label="Checking today's meals">
          <Bone className="h-12 w-full mb-4" />
          <View className="bg-card rounded-md border border-border p-5">
            <Bone className="h-7 w-3/4" />
            <Bone className="h-8 w-1/3 mt-8" />
            <Bone className="h-5 w-2/3 mt-3" />
            <Bone className="h-24 w-full mt-4" />
          </View>
        </Skeleton>
      ) : !hasData ? (
        // Never say "within your limits" about meals we couldn't load.
        <Card>
          <ErrorState title="Couldn't check your meals" onRetry={refetch} />
        </Card>
      ) : !loggedToday ? (
        <EmptyState
          icon={Utensils}
          title="Nothing logged yet today"
          message="Log a meal and we'll compare it with your limits."
          action={{ label: "Log a meal", icon: Camera, onPress: () => router.dismissTo("/(tabs)/scan") }}
        />
      ) : nutrientAlerts.length === 0 ? (
        <EmptyState
          icon={CheckCircle2}
          title="All within your limits"
          message="No nutrient is over its limit in the meals you logged today."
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
