import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ChevronRight, RefreshCw, Repeat, Utensils } from "lucide-react-native";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import Card from "@/components/Card";
import SectionTitle from "@/components/SectionTitle";
import Button from "@/components/Button";
import Banner from "@/components/Banner";
import LoadingState from "@/components/LoadingState";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import IconSpot, { SLOT_TONE } from "@/components/IconSpot";
import RecipeFit from "@/components/RecipeFit";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/AuthContext";
import { getLimitsForStage } from "@/lib/ckdLimits";
import { SLOTS, SLOT_LABEL, KIDNEY_NUTRIENTS, type MealSlot } from "@/lib/mealTargets";
import { optionsForSlot, planTotals, useMealPlan } from "@/lib/mealPlan";
import { recipeById } from "@/data/recipes";
import References from "@/components/References";

export default function MealPlanScreen() {
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const limits = getLimitsForStage(user?.ckd_stage, user?.weight_kg, user?.has_diabetes);
  const { plan, custom, setSlot, reset } = useMealPlan(user?.id, limits);
  const [swapping, setSwapping] = useState<MealSlot | null>(null);

  if (!plan) {
    return (
      <Screen header={<ScreenHeader title="My meal plan" onBack={() => router.back()} />}>
        <LoadingState label="Building your plan…" />
      </Screen>
    );
  }

  const totals = planTotals(plan);

  return (
    <Screen
      header={
        <ScreenHeader
          title="My meal plan"
          subtitle={custom ? "Your own plan — change any meal" : "Suggested for your limits — change any meal"}
          onBack={() => router.back()}
        />
      }
    >
      <MedicalDisclaimer />

      {!user?.ckd_stage ? (
        <Banner tone="info" title="Set your CKD stage" message="Plans are matched to the limits for your stage." onPress={() => router.navigate("/settings?tab=health")} />
      ) : null}

      {/* Plan totals vs daily limits */}
      <Card className="mb-4">
        <SectionTitle title="Whole day (estimate)" action={<Text className="text-caption font-bold text-muted-foreground">~{totals.calories} kcal</Text>} />
        {KIDNEY_NUTRIENTS.map((n) => {
          const v = totals[n.key];
          const lim = limits[n.key];
          const over = v > lim;
          return (
            <View key={n.key} className="flex-row justify-between py-1">
              <Text className="text-body text-foreground">{n.label}</Text>
              <Text className={`text-body font-bold ${over ? "text-danger" : "text-foreground"}`}>
                ~{Math.round(v)} / {lim} {n.unit}{over ? " · over" : ""}
              </Text>
            </View>
          );
        })}
        <Text className="text-caption text-muted-foreground mt-2">
          Calories may be low for your needs — add extra rice, bread or noodles if your dietitian advises.
        </Text>
      </Card>

      {SLOTS.map((slot) => {
        const r = recipeById(plan[slot]);
        if (!r) return null;
        const open = swapping === slot;
        return (
          <Card key={slot} className="mb-4">
            <Pressable
              onPress={() => router.push({ pathname: "/recipe/[id]", params: { id: r.id } })}
              accessibilityRole="link"
              className="flex-row items-center active:opacity-70"
            >
              <IconSpot icon={Utensils} tone={SLOT_TONE[slot]} />
              <View className="flex-1 mx-3">
                <Text className="text-caption font-bold text-muted-foreground">{SLOT_LABEL[slot]}</Text>
                <Text className="text-body font-bold text-foreground">{r.title}</Text>
              </View>
              <ChevronRight size={20} color={colors.mutedForeground} />
            </Pressable>
            {user?.ckd_stage ? <RecipeFit recipe={r} limits={limits} slot={slot} className="mt-2" /> : null}
            <View className="flex-row mt-3 -mx-1">
              <View className="flex-1 mx-1">
                <Button size="sm" variant="outline" icon={Repeat} onPress={() => setSwapping(open ? null : slot)}>
                  {open ? "Close" : "Swap"}
                </Button>
              </View>
            </View>
            {open ? (
              <View className="mt-3 border-t border-border pt-3">
                {optionsForSlot(slot, limits).map((o) => (
                  <Pressable
                    key={o.id}
                    onPress={() => {
                      setSlot(slot, o.id);
                      setSwapping(null);
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: o.id === r.id }}
                    className={`rounded-sm px-3 py-3 mb-2 border active:opacity-70 ${
                      o.id === r.id ? "border-primary bg-primary-soft" : "border-border"
                    }`}
                  >
                    <Text className="text-body font-bold text-foreground">{o.title}</Text>
                    {user?.ckd_stage ? <RecipeFit recipe={o} limits={limits} slot={slot} className="mt-1" /> : null}
                  </Pressable>
                ))}
              </View>
            ) : null}
          </Card>
        );
      })}

      {custom ? (
        <Button variant="ghost" icon={RefreshCw} onPress={reset}>
          Go back to the suggested plan
        </Button>
      ) : null}
      <References keys={["ASEAN FCD 2014", "USDA FDC", "KDOQI 2020"]} note="Meals come from our recipes (ASEAN ingredient values); targets split your daily limits." />
    </Screen>
  );
}
