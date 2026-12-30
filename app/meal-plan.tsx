import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { RefreshCw } from "lucide-react-native";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import Card from "@/components/Card";
import SectionTitle from "@/components/SectionTitle";
import Button from "@/components/Button";
import Banner from "@/components/Banner";
import Skeleton, { Bone } from "@/components/Skeleton";
import { AllergyListNote, AllergyTag } from "@/components/AllergyNotice";
import { useToast } from "@/components/Toast";
import { checkAllergies, checkRecipe } from "@/lib/allergies";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import RecipePhoto from "@/components/RecipePhoto";
import RecipeFit from "@/components/RecipeFit";
import { useAuth } from "@/lib/AuthContext";
import { getLimitsForStage } from "@/lib/ckdLimits";
import { SLOTS, SLOT_LABEL, KIDNEY_NUTRIENTS, type MealSlot } from "@/lib/mealTargets";
import { optionsForSlot, planTotals, useMealPlan } from "@/lib/mealPlan";
import { recipeById } from "@/data/recipes";
import References from "@/components/References";

export default function MealPlanScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const limits = getLimitsForStage(user?.ckd_stage, user?.weight_kg, user?.has_diabetes);
  const { plan, custom, setSlot, restore, reset } = useMealPlan(user?.id, limits);
  const toast = useToast();
  const allergies = user?.food_allergies;
  const [swapping, setSwapping] = useState<MealSlot | null>(null);

  if (!plan) {
    return (
      <Screen header={<ScreenHeader title="My meal plan" onBack={() => router.back()} />}>
        <MedicalDisclaimer />
        <Skeleton label="Loading your meal plan">
          <Bone className="h-[232px] w-full rounded-md mb-4" />
          {SLOTS.map((s) => (
            <View key={s} className="bg-card rounded-md border border-border p-5 mb-4">
              <View className="flex-row items-center">
                <Bone className="h-10 w-10" />
                <View className="flex-1 mx-3">
                  <Bone className="h-4 w-1/4" />
                  <Bone className="h-5 w-3/4 mt-2" />
                </View>
              </View>
            </View>
          ))}
        </Skeleton>
      </Screen>
    );
  }

  const totals = planTotals(plan);
  const undoTo = custom ? () => restore(plan) : reset;

  return (
    <Screen
      header={
        <ScreenHeader
          title="My meal plan"
          subtitle={custom ? "Your own plan. Change any meal." : "Suggested for your limits. Change any meal."}
          onBack={() => router.back()}
        />
      }
    >
      <MedicalDisclaimer />

      {!user?.ckd_stage ? (
        <Banner tone="info" title="Set your CKD stage" message="Plans are matched to the limits for your stage." onPress={() => router.navigate("/settings?tab=health")} />
      ) : null}

      <AllergyListNote {...checkAllergies(allergies, [])} />

      {/* Plan totals vs daily limits */}
      <Card className="mb-3">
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
          Calories may be low for your needs. Add extra rice, bread or noodles if your dietitian advises.
        </Text>
      </Card>

      {SLOTS.map((slot) => {
        const r = recipeById(plan[slot]);
        if (!r) return null;
        const open = swapping === slot;
        return (
          <Card key={slot} className="mb-3">
            <View className="flex-row items-center">
              <Pressable
                onPress={() => router.push({ pathname: "/recipe/[id]", params: { id: r.id } })}
                accessibilityRole="link"
                accessibilityHint="Opens the recipe"
                className="flex-1 flex-row items-center active:opacity-70"
              >
                <RecipePhoto recipe={r} size={64} />
                <View className="flex-1 mx-3">
                  <Text className="text-caption font-bold text-muted-foreground">{SLOT_LABEL[slot]}</Text>
                  <Text className="text-body font-bold text-foreground">{r.title}</Text>
                </View>
              </Pressable>
              <Button size="sm" variant="secondary" accessibilityLabel={`Change ${SLOT_LABEL[slot].toLowerCase()}`} onPress={() => setSwapping(open ? null : slot)}>
                {open ? "Close" : "Change"}
              </Button>
            </View>
            {user?.ckd_stage ? <RecipeFit recipe={r} limits={limits} slot={slot} className="mt-2" /> : null}
            <AllergyTag check={checkRecipe(allergies, r)} className="mt-2" />
            {open ? (
              <View className="mt-3 border-t border-border pt-3">
                {optionsForSlot(slot, limits).map((o) => (
                  <Pressable
                    key={o.id}
                    onPress={() => {
                      setSwapping(null);
                      if (o.id === r.id) return;
                      setSlot(slot, o.id);
                      toast(`${SLOT_LABEL[slot]} changed`, "success", { action: { label: "Undo", onPress: undoTo }, durationMs: 5000 });
                    }}
                    accessibilityRole="radio"
                    accessibilityState={{ checked: o.id === r.id }}
                    className={`rounded-sm px-3 py-3 mb-2 border active:opacity-70 ${
                      o.id === r.id ? "border-primary bg-primary-soft" : "border-border"
                    }`}
                  >
                    <View className="flex-row items-center">
                      <RecipePhoto recipe={o} size={48} />
                      <Text className="flex-1 text-body font-bold text-foreground ml-3">{o.title}</Text>
                    </View>
                    {user?.ckd_stage ? <RecipeFit recipe={o} limits={limits} slot={slot} className="mt-1" /> : null}
                    <AllergyTag check={checkRecipe(allergies, o)} className="mt-1" />
                  </Pressable>
                ))}
              </View>
            ) : null}
          </Card>
        );
      })}

      {custom ? (
        <Button variant="ghost" icon={RefreshCw}
          onPress={() => {
            reset();
            toast("Suggested plan is back", "success", { action: { label: "Undo", onPress: () => restore(plan) }, durationMs: 5000 });
          }}
        >
          Go back to the suggested plan
        </Button>
      ) : null}
      <References keys={["ASEAN FCD 2014", "USDA FDC", "KDOQI 2020"]} note="Meals come from our recipes (ASEAN ingredient values); targets split your daily limits." />
    </Screen>
  );
}
