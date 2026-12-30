import { Text, View } from "react-native";
import Card from "./Card";
import SectionTitle from "./SectionTitle";
import References from "./References";
import RulerSlider from "./RulerSlider";
import { useAuth } from "@/lib/AuthContext";
import { getLimitsForStage, stageLabel } from "@/lib/ckdLimits";
import { KIDNEY_NUTRIENTS, mealTargets } from "@/lib/mealTargets";
import { useFluids } from "@/lib/fluids";

/** Profile → "My kidney plan": the daily limits and the fluid goal. */
export default function KidneyPlanSummary() {
  const { user } = useAuth();
  const stage = user?.ckd_stage ?? null;
  const limits = getLimitsForStage(stage, user?.weight_kg, user?.has_diabetes);
  const fluids = useFluids(user?.id);

  return (
    <>
      <Card className="mb-3">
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

      </Card>

      <References keys={["MOH CPG 2018", "KDIGO 2024", "KDOQI 2020"]} note="Daily limits follow these kidney nutrition guidelines." className="mb-3" />
    </>
  );
}
