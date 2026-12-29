import React, { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { ChevronDown, ChevronUp } from "lucide-react-native";
import { useTheme } from "@/lib/theme";

/**
 * Detail the user can open. `summary` says what is inside, so nobody has to
 * open it to find out. Never put a danger, allergy or emergency message here.
 */
export default function Disclosure({
  title,
  summary,
  defaultOpen = false,
  children,
  className = "",
}: {
  title: string;
  summary?: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState(defaultOpen);
  const Chevron = open ? ChevronUp : ChevronDown;
  return (
    <View className={className}>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={summary ? `${title}. ${summary}` : title}
        className="flex-row items-center min-h-touch py-2 active:opacity-70"
      >
        <View className="flex-1 pr-3">
          <Text className="text-body font-bold text-foreground">{title}</Text>
          {summary ? <Text className="text-caption text-muted-foreground">{summary}</Text> : null}
        </View>
        <Chevron size={20} color={colors.mutedForeground} />
      </Pressable>
      {open ? <View className="pt-2 pb-3">{children}</View> : null}
    </View>
  );
}
