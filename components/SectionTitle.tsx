import React from "react";
import { Text, View } from "react-native";
import type { LucideIcon } from "lucide-react-native";
import { useTheme } from "@/lib/theme";
import type { Palette } from "@/lib/theme";

export default function SectionTitle({
  icon: Icon,
  title,
  action,
  tone = "primary",
  className = "mb-4",
}: {
  icon?: LucideIcon;
  title: string;
  action?: React.ReactNode;
  /** Icon colour — use the topic hue (fluid, gold …) to tell sections apart. */
  tone?: keyof Palette;
  className?: string;
}) {
  const { colors } = useTheme();
  return (
    <View className={`flex-row items-center ${className}`}>
      {Icon ? (
        <View className="h-8 w-8 rounded-full items-center justify-center" style={{ backgroundColor: colors[tone] }}>
          <Icon size={18} color={colors.card} strokeWidth={2.5} />
        </View>
      ) : null}
      <Text
        className={`flex-1 text-body font-bold text-foreground ${Icon ? "ml-2" : ""}`}
        accessibilityRole="header"
      >
        {title}
      </Text>
      {action}
    </View>
  );
}
