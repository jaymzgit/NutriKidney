import { Pressable, Text } from "react-native";
import Card from "@/components/Card";
import Disclosure from "@/components/Disclosure";
import TextField from "@/components/TextField";
import { CKD_STAGE_DESCRIPTIONS, CKD_STAGE_OPTIONS, isTreatmentStage } from "@/lib/ckdLimits";
import { stageFromEgfr } from "@/lib/egfr";
import { YES_NO } from "@/lib/profileInput";
import type { Choices } from "@/lib/profileInput";
import type { useField } from "@/lib/useField";
import ChoiceField from "./ChoiceField";

export type SetChoice = <K extends keyof Choices>(key: K, value: Choices[K]) => void;

/** CKD stage, eGFR and other conditions. Used by sign up and by Settings, so both ask the same way. */
export default function HealthQuestions({
  choices,
  onChange,
  egfr,
}: {
  choices: Choices;
  onChange: SetChoice;
  egfr: ReturnType<typeof useField<number | null>>;
}) {
  const stage = choices.ckdStage;
  const suggested = egfr.value ? stageFromEgfr(egfr.value) : null;

  return (
    <>
      <Card className="mb-4">
        <ChoiceField
          label="CKD stage"
          why="Sets your daily sodium, potassium, phosphorus and protein limits."
          options={CKD_STAGE_OPTIONS as { value: string; label: string }[]}
          value={stage}
          onChange={(v) => onChange("ckdStage", v)}
          chipClassName="min-w-[64px]"
        />
        <Text className="text-body text-muted-foreground">
          {(stage && CKD_STAGE_DESCRIPTIONS[stage]) || "Not sure? Ask your doctor, or leave this blank for now."}
        </Text>
        <Disclosure title="What the stages mean" summary="Each stage and its eGFR range" className="mt-2">
          {CKD_STAGE_OPTIONS.map(({ value }) => (
            <Text key={value} className="text-body text-foreground mb-2">
              {CKD_STAGE_DESCRIPTIONS[value]}
            </Text>
          ))}
        </Disclosure>

        <TextField
          label="Latest eGFR (optional)"
          suffix="mL/min"
          placeholder="e.g. 45"
          keyboardType="decimal-pad"
          hint="It is on your blood test report. Used for your diet tips and to suggest a stage."
          containerClassName="mt-3 mb-0"
          {...egfr.props}
        />
        {suggested && suggested !== stage && !isTreatmentStage(stage) ? (
          <Pressable
            onPress={() => onChange("ckdStage", suggested)}
            accessibilityRole="button"
            className="mt-4 bg-primary-soft border border-primary/30 rounded-sm p-4 active:opacity-80"
          >
            <Text className="text-body text-foreground">
              Based on your eGFR of {egfr.value}, your stage may be <Text className="font-bold">{suggested}</Text>.
            </Text>
            <Text className="text-body font-bold text-primary mt-1">Tap to use stage {suggested}</Text>
          </Pressable>
        ) : null}
      </Card>

      <Card className="mb-4">
        <ChoiceField
          label="Do you have diabetes?"
          why="Can change your protein limit, and adds diabetes tips. If left blank, your limit is worked out without diabetes."
          options={YES_NO}
          value={choices.hasDiabetes}
          onChange={(v) => onChange("hasDiabetes", v)}
          chipClassName="min-w-[64px]"
        />
        <ChoiceField
          label="Do you have high blood pressure (hypertension)?"
          why="Puts tips about salt first."
          options={YES_NO}
          value={choices.hasHypertension}
          onChange={(v) => onChange("hasHypertension", v)}
          className="mt-4"
          chipClassName="min-w-[64px]"
        />
      </Card>
    </>
  );
}
