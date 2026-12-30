import { Text, View } from "react-native";
import Card from "@/components/Card";
import Chip from "@/components/Chip";
import TextField from "@/components/TextField";
import { ACTIVITY_LEVELS, COMMON_ALLERGIES, DIETARY_PREFERENCES, hasAllergy, toggleAllergy } from "@/lib/profileInput";
import type { Choices } from "@/lib/profileInput";
import ChoiceField from "./ChoiceField";
import type { SetChoice } from "./HealthQuestions";

/** Activity, food preference and allergies. Used by sign up and by Settings. */
export default function LifestyleQuestions({ choices, onChange }: { choices: Choices; onChange: SetChoice }) {
  const allergies = choices.foodAllergies;
  return (
    <>
      <Card className="mb-3">
        <ChoiceField
          label="How active are you?"
          why="Kept in your profile. It does not change your limits."
          options={ACTIVITY_LEVELS}
          value={choices.activityLevel}
          onChange={(v) => onChange("activityLevel", v)}
        />
        <ChoiceField
          label="Dietary preference"
          why="Kept in your profile. The app does not filter recipes or meals by it."
          options={DIETARY_PREFERENCES}
          value={choices.dietaryPreference}
          onChange={(v) => onChange("dietaryPreference", v)}
          className="mt-4"
        />
      </Card>

      <Card className="mb-3">
        <Text className="text-body font-bold text-foreground" accessibilityRole="header">
          Food allergies or intolerances
        </Text>
        <Text className="text-body text-foreground mt-1 mb-3">
          Recipes warn you when they mention these foods. The check can miss some, so always read the label or ask the cook.
        </Text>
        <View className="flex-row flex-wrap">
          {COMMON_ALLERGIES.map((item) => (
            <Chip
              key={item}
              role="checkbox"
              label={item}
              selected={hasAllergy(allergies, item)}
              onPress={() => onChange("foodAllergies", toggleAllergy(allergies, item))}
            />
          ))}
        </View>
        <TextField
          label="Your list"
          value={allergies}
          onChangeText={(v) => onChange("foodAllergies", v)}
          placeholder="Tap above, or type others"
          hint="Put a comma between each one."
          containerClassName="mt-2 mb-0"
        />
      </Card>
    </>
  );
}
