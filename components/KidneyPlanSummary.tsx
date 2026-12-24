import { Text, View } from "react-native";
import { useRouter } from "expo-router";
import { ScanText } from "lucide-react-native";
import Card from "./Card";
import SectionTitle from "./SectionTitle";
import ListRow from "./ListRow";
import RulerSlider from "./RulerSlider";
import { useAuth } from "@/lib/AuthContext";
import { getLimitsForStage, stageLabel } from "@/lib/ckdLimits";
import { KIDNEY_NUTRIENTS, SLOTS, SLOT_LABEL, mealTargets } from "@/lib/mealTargets";
import { useFluids } from "@/lib/fluids";
import { useMealPlan } from "@/lib/mealPlan";
import { recipeById } from "@/data/recipes";

/** Profile → "My kidney plan": the patient's saved summary in one place. */
export default function KidneyPlanSummary() {
  const router = useRouter();
  const { user } = useAuth();
  const stage = user?.ckd_stage ?? null;
  const limits = getLimitsForStage(stage, user?.weight_kg, user?.has_diabetes);
  const fluids = useFluids(user?.id);
  const { plan } = useMealPlan(user?.id, limits);

  return (
    <>
      <Card className="mb-4">
        <SectionTitle title="My kidney plan" />
        <Text className="text-caption text-muted-foreground mb-3">
          {stage
            ? `Daily limits for ${stageLabel(stage)}${user?.weight_kg ? ` at ${user.weight_kg} kg` : ""}. Split 30% per meal + 10% snack.`
            : "Set your CKD stage in Settings → Health to get personal limits."}
        </Text>

        {/* Limits table: daily + per meal */}
        <View className="flex-row border-b border-border pb-2 mb-1">
          <Text className="flex-1 text-caption font-bold text-muted-foreground">Nutrient</Text>
          <Text className="w-16 text-caption font-bold text-muted-foreground text-right">Day</Text>
          <Text className="w-16 text-caption font-bold text-muted-foreground text-right">Meal</Text>
          <Text className="w-14 text-caption font-bold text-muted-foreground text-right">Snack</Text>
        </View>
        {KIDNEY_NUTRIENTS.map((n) => (
          <View key={n.key} className="flex-row py-1">
            <Text className="flex-1 text-body text-foreground">
              {n.label}
              <Text className="text-caption text-muted-foreground"> {n.unit}</Text>
            </Text>
            <Text className="w-16 text-body font-bold text-foreground text-right">
              {limits[n.key]}
            </Text>
            <Text className="w-16 text-body text-foreground text-right">{mealTargets(limits, "lunch")[n.key]}</Text>
            <Text className="w-14 text-body text-foreground text-right">{mealTargets(limits, "snack")[n.key]}</Text>
          </View>
        ))}

        <View className="mt-4">
          <View className="flex-row items-baseline justify-between mb-2">
            <Text className="text-caption font-bold text-muted-foreground">Daily fluid goal</Text>
            <Text className="text-title font-bold text-foreground">
              {fluids.goal}
              <Text className="text-caption font-normal text-muted-foreground"> mL</Text>
            </Text>
          </View>
          <RulerSlider
            label="Daily fluid goal"
            unit="millilitres"
            value={fluids.goal}
            min={500}
            max={4000}
            step={100}
            labelEvery={5}
            onChange={fluids.setGoal}
          />
          <Text className="text-caption text-muted-foreground mt-1">
            Use the amount your care team gives you. Fluid needs differ a lot, especially on dialysis.
          </Text>
        </View>

        {plan ? (
          <View className="mt-4">
            <Text className="text-caption font-bold text-muted-foreground mb-1">Today's plan</Text>
            {SLOTS.map((s) => (
              <Text key={s} className="text-body text-foreground">
                <Text className="font-bold">{SLOT_LABEL[s]}: </Text>
                {recipeById(plan[s])?.title ?? "—"}
              </Text>
            ))}
          </View>
        ) : null}
      </Card>

      <ListRow icon={ScanText} title="Check a food label" subtitle="Find hidden phosphate and potassium additives" onPress={() => router.navigate("/label-check")} className="mb-4" />
    </>
  );
}
