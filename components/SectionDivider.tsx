import { Text, View } from "react-native";
import { useTheme } from "@/lib/theme";
import type { Palette } from "@/lib/theme";

/** Labelled rule that separates groups of cards on a long screen. */
export default function SectionDivider({
  label,
  tone = "primary",
}: {
  label: string;
  tone?: keyof Palette;
}) {
  const { colors } = useTheme();
  return (
    <View className="flex-row items-center mt-4 mb-4">
      <View className="h-3 w-3 rounded-full" style={{ backgroundColor: colors[tone] }} />
      <Text
        accessibilityRole="header"
        className="text-caption font-bold text-muted-foreground uppercase tracking-widest ml-2"
      >
        {label}
      </Text>
      <View className="flex-1 h-px bg-border ml-3" />
    </View>
  );
}
