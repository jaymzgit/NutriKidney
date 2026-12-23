import { Text, View } from "react-native";
import { Lightbulb, Target } from "lucide-react-native";
import Card from "./Card";
import Chip from "./Chip";
import SectionTitle from "./SectionTitle";
import Banner from "./Banner";
import StatusBadge from "./StatusBadge";
import { useTheme } from "@/lib/theme";
import type { Palette } from "@/lib/theme";
import { approxNumber } from "@/lib/estimate";
import type { NutrientLimits } from "@/lib/ckdLimits";
import {
  KIDNEY_NUTRIENTS,
  SLOTS,
  SLOT_LABEL,
  SLOT_SHARE,
  mealAdvice,
  mealTargets,
  type KidneyNutrient,
  type KidneyTotals,
  type MealSlot,
} from "@/lib/mealTargets";
import { COOKING_SWAPS, swapFactors, type SwapKey } from "@/lib/cookingSwaps";
import { kidneyScore, scoreVerdict } from "@/lib/gamification";

/** Colour per kidney nutrient — used for bars across the app. */
export const NUTRIENT_HUE: Record<KidneyNutrient, { fg: keyof Palette; soft: string; text: string }> = {
  sodium: { fg: "sodium", soft: "bg-sodium-soft", text: "text-sodium" },
  potassium: { fg: "potassium", soft: "bg-potassium-soft", text: "text-potassium" },
  phosphorus: { fg: "phosphorus", soft: "bg-phosphorus-soft", text: "text-phosphorus" },
  protein: { fg: "protein", soft: "bg-protein-soft", text: "text-protein" },
};

/**
 * "How does this meal fit?" — meal slot, cooking swaps, this meal vs the
 * slot's target, a 0–100 meal Kidney Score and advice for later.
 * `rawTotals` are before swaps; swaps are applied here for display.
 */
export default function MealImpact({
  rawTotals,
  todayTotals,
  limits,
  hasStage,
  slot,
  onSlotChange,
  swaps,
  onSwapsChange,
}: {
  rawTotals: KidneyTotals;
  todayTotals: KidneyTotals;
  limits: NutrientLimits;
  hasStage: boolean;
  slot: MealSlot;
  onSlotChange: (s: MealSlot) => void;
  swaps: SwapKey[];
  onSwapsChange: (s: SwapKey[]) => void;
}) {
  const { colors } = useTheme();
  const f = swapFactors(swaps);
  const totals: KidneyTotals = {
    ...rawTotals,
    sodium: rawTotals.sodium * f.sodium,
    potassium: rawTotals.potassium * f.potassium,
  };
  const targets = mealTargets(limits, slot);
  const remaining: KidneyTotals = {
    sodium: limits.sodium - todayTotals.sodium - totals.sodium,
    potassium: limits.potassium - todayTotals.potassium - totals.potassium,
    phosphorus: limits.phosphorus - todayTotals.phosphorus - totals.phosphorus,
    protein: limits.protein - todayTotals.protein - totals.protein,
  };
  const score = kidneyScore(totals, targets);
  const verdict = scoreVerdict(score);
  const advice = hasStage ? mealAdvice(totals, targets, remaining, limits) : [];

  const toggleSwap = (k: SwapKey) =>
    onSwapsChange(swaps.includes(k) ? swaps.filter((s) => s !== k) : [...swaps, k]);

  return (
    <>
      {/* Cooking swaps */}
      <Card className="mb-4">
        <SectionTitle title="How was it cooked?" className="mb-2" />
        <Text className="text-caption text-muted-foreground mb-3">
          Tick any swaps you made. We lower the estimate and you earn XP.
        </Text>
        {COOKING_SWAPS.map((s) => {
          const on = swaps.includes(s.key);
          const saved = rawTotals[s.nutrient] * (1 - s.factor);
          return (
            <View key={s.key} className="mb-2">
              <Chip label={s.label} selected={on} role="checkbox" onPress={() => toggleSwap(s.key)} className="self-start mr-0" />
              <Text className="text-caption text-muted-foreground -mt-1 mb-1">
                {on && saved > 0
                  ? `Saves ${approxNumber(saved, "mg")} mg ${s.nutrient}. ${s.detail}`
                  : s.detail}
              </Text>
            </View>
          );
        })}
      </Card>

      {/* Meal target */}
      <Card className="mb-4">
        <SectionTitle
          icon={Target}
          title="This meal vs your target"
          action={hasStage ? <StatusBadge level={verdict.level} label={`${score} · ${verdict.label}`} /> : undefined}
        />
        <View className="flex-row flex-wrap mb-2" accessibilityRole="radiogroup" accessibilityLabel="Which meal is this?">
          {SLOTS.map((s) => (
            <Chip key={s} label={SLOT_LABEL[s]} selected={slot === s} onPress={() => onSlotChange(s)} />
          ))}
        </View>

        {!hasStage ? (
          <Banner
            tone="info"
            title="Set your CKD stage"
            message="Add it in Settings → Health to see a target for each meal."
            className="mb-0"
          />
        ) : (
          <>
            <Text className="text-caption text-muted-foreground mb-4">
              {SLOT_LABEL[slot]} target = {Math.round(SLOT_SHARE[slot] * 100)}% of your daily limit
              (3 meals + 1 snack).
            </Text>
            {KIDNEY_NUTRIENTS.map((n) => {
              const hue = NUTRIENT_HUE[n.key];
              const ratio = targets[n.key] > 0 ? totals[n.key] / targets[n.key] : 0;
              const over = ratio > 1;
              return (
                <View
                  key={n.key}
                  className="mb-4"
                  accessible
                  accessibilityLabel={`${n.label}: about ${approxNumber(totals[n.key], n.unit)} of ${targets[n.key]} ${n.unit} target${over ? ", over target" : ""}`}
                >
                  <View className="flex-row justify-between mb-1">
                    <Text className={`text-body font-bold ${hue.text}`}>{n.label}</Text>
                    <Text className={`text-body ${over ? "text-danger font-bold" : "text-foreground"}`}>
                      {approxNumber(totals[n.key], n.unit)} / {targets[n.key]} {n.unit}
                    </Text>
                  </View>
                  <View className={`h-3 rounded-full overflow-hidden ${hue.soft}`}>
                    <View
                      style={{
                        width: `${Math.min(ratio, 1) * 100}%`,
                        height: "100%",
                        borderRadius: 999,
                        backgroundColor: over ? colors.danger : colors[hue.fg],
                      }}
                    />
                  </View>
                  {over ? (
                    <Text className="text-caption font-bold text-danger mt-1">
                      {Math.round(ratio * 100)}% of this meal's target
                    </Text>
                  ) : null}
                </View>
              );
            })}

            {advice.map((tip, i) => (
              <View key={i} className="flex-row bg-gold-soft rounded-sm p-3 mb-2">
                <Lightbulb size={18} color={colors.gold} />
                <Text className="flex-1 ml-2 text-caption text-foreground">{tip}</Text>
              </View>
            ))}
          </>
        )}
      </Card>
    </>
  );
}
