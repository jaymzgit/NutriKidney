import React from "react";
import { Text, View } from "react-native";

export default function SectionTitle({
  title,
  action,
  className = "mb-4",
}: {
  title: string;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <View className={`flex-row items-center ${className}`}>
      <Text className="flex-1 text-body font-bold text-foreground" accessibilityRole="header">
        {title}
      </Text>
      {action}
    </View>
  );
}
