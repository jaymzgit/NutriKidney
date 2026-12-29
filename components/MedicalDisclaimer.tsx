import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ChevronDown, ChevronUp, Info } from "lucide-react-native";
import { useTheme } from "@/lib/theme";

/**
 * Standing reminder that the app assists rather than prescribes.
 * Collapsed by default but always says "This is an assistant"; tap for details.
 * Place it at the top of a screen, directly under the header.
 */
export default function MedicalDisclaimer({
  className = "mb-4",
}: {
  className?: string;
}) {
  const { colors } = useTheme();
  const [expanded, setExpanded] = useState(false);
  const Chevron = expanded ? ChevronUp : ChevronDown;

  return (
    <Pressable
      onPress={() => setExpanded((e) => !e)}
      accessibilityRole="button"
      accessibilityState={{ expanded }}
      accessibilityLabel="This is an assistant, not medical advice"
      accessibilityHint={expanded ? "Hides the details" : "Shows the details"}
      className={`min-h-touch justify-center rounded-md border border-info/30 bg-info-soft px-4 py-3 active:opacity-80 ${className}`}
    >
      <View className="flex-row items-center">
        <Info size={18} color={colors.info} />
        <Text className="flex-1 ml-2 text-caption font-bold text-info">
          This is an assistant, not medical advice
        </Text>
        <Chevron size={18} color={colors.info} />
      </View>
      {expanded ? (
        <Text className="text-caption text-foreground mt-2">
          Portions and nutrient values are estimates. NutriKidney does not
          diagnose or treat any condition. Your doctor or dietitian has the
          final say on your diet, fluids and medicines.
        </Text>
      ) : null}
    </Pressable>
  );
}
