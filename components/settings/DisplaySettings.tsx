import { Pressable, Text, View } from "react-native";
import { Monitor, Moon, Sun } from "lucide-react-native";
import Card from "@/components/Card";
import SectionTitle from "@/components/SectionTitle";
import SegmentedControl from "@/components/SegmentedControl";
import { tokens, useTheme } from "@/lib/theme";
import type { ThemePreference } from "@/lib/theme";

export const THEME_OPTIONS: { value: ThemePreference; label: string; icon: typeof Sun }[] = [
  { value: "system", label: "Auto", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

/** Theme and text size. Both change at once, so there is nothing to save. */
export default function DisplaySettings() {
  const { colors, preference, setPreference, textScale, setTextScale } = useTheme();
  return (
    <Card className="mb-3">
      <SectionTitle title="Theme" className="mb-2" />
      <SegmentedControl options={THEME_OPTIONS} value={preference} onChange={setPreference} />
      <Text className="text-caption text-muted-foreground mt-2">
        {preference === "system"
          ? "Follows your phone's light or dark setting."
          : preference === "dark"
          ? "Dark background, easier on the eyes at night."
          : "Light background, best in bright rooms."}
      </Text>

      <Text className="text-caption font-bold text-muted-foreground mt-6 mb-2">Text size</Text>
      <View className="flex-row -mx-1" accessibilityRole="radiogroup">
        {tokens.textScales.map(({ value, label }, i) => {
          const selected = textScale === value;
          return (
            <Pressable
              key={value}
              onPress={() => setTextScale(value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              accessibilityLabel={`${label} text`}
              className="flex-1 px-1"
            >
              <View
                className={`min-h-touch rounded-sm border items-center justify-center py-2 ${
                  selected ? "border-primary bg-primary-soft" : "border-border bg-card"
                }`}
              >
                <Text
                  style={{
                    fontSize: 15 + i * 4,
                    fontFamily: tokens.font.bold,
                    color: selected ? colors.primary : colors.foreground,
                  }}
                >
                  A
                </Text>
              </View>
              <Text
                numberOfLines={1}
                className={`text-caption text-center mt-1 ${selected ? "text-primary font-bold" : "text-muted-foreground"}`}
              >
                {label}
              </Text>
            </Pressable>
          );
        })}
      </View>
      <View className="bg-muted rounded-sm p-4 mt-4">
        <Text className="text-body text-foreground">
          This is how text will look. Your meals, limits and results will all use this size.
        </Text>
      </View>
    </Card>
  );
}
