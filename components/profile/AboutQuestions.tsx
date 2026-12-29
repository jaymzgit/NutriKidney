import Card from "@/components/Card";
import TextField from "@/components/TextField";
import { GENDERS } from "@/lib/profileInput";
import type { Choices } from "@/lib/profileInput";
import type { useField } from "@/lib/useField";
import ChoiceField from "./ChoiceField";
import type { SetChoice } from "./HealthQuestions";

export type NumberField = ReturnType<typeof useField<number | null>>;

const KEPT = "Kept in your profile. It does not change your limits.";

export function WeightField({ field }: { field: NumberField }) {
  return (
    <TextField
      label="Weight (optional)"
      suffix="kg"
      placeholder="e.g. 68.5"
      keyboardType="decimal-pad"
      hint="Sets your daily energy and protein limits. If left blank, they are worked out for 60 kg."
      {...field.props}
    />
  );
}

/** Weight, height, age and gender, for sign up. */
export default function AboutQuestions({
  weight,
  height,
  age,
  choices,
  onChange,
}: {
  weight: NumberField;
  height: NumberField;
  age: NumberField;
  choices: Choices;
  onChange: SetChoice;
}) {
  return (
    <Card>
      <WeightField field={weight} />
      <TextField
        label="Height (optional)"
        suffix="cm"
        placeholder="e.g. 165"
        keyboardType="decimal-pad"
        hint={KEPT}
        {...height.props}
      />
      <TextField label="Age (optional)" suffix="years" placeholder="e.g. 62" keyboardType="number-pad" hint={KEPT} {...age.props} />
      <ChoiceField
        label="Gender"
        why={KEPT}
        options={GENDERS}
        value={choices.gender}
        onChange={(v) => onChange("gender", v)}
        className="mt-2"
      />
    </Card>
  );
}
