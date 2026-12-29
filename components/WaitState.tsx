import { useEffect, useState } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { Check } from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import { useTheme } from "@/lib/theme";
import Button from "./Button";

/**
 * A wait of unknown length. Lists the real steps and, once it runs long, says
 * so and offers a way out. Pass the step the code is actually on: never move
 * it with a timer.
 */
export default function WaitState({
  title,
  stages,
  current = 0,
  slowAfterMs = 6000,
  slowMessage = "This is taking longer than usual. You can keep waiting.",
  actions = [],
}: {
  title: string;
  stages?: string[];
  current?: number;
  slowAfterMs?: number;
  slowMessage?: string;
  /** Ways out. The first shows at once, the rest once the wait is slow. */
  actions?: { label: string; onPress: () => void; icon?: LucideIcon }[];
}) {
  const { colors } = useTheme();
  const [slow, setSlow] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSlow(true), slowAfterMs);
    return () => clearTimeout(t);
  }, [slowAfterMs]);

  return (
    <View className="py-6 px-2">
      <View accessibilityLiveRegion="polite">
        <Text className="text-title font-bold text-foreground text-center">{title}</Text>
        {stages?.length ? (
          <View className="mt-5 self-center">
            {stages.map((stage, i) => (
              <View
                key={stage}
                className="flex-row items-center min-h-[36px]"
                accessible
                accessibilityLabel={`${stage}, ${i < current ? "done" : i === current ? "in progress" : "waiting"}`}
              >
                <View className="w-6 items-center mr-3">
                  {i < current ? (
                    <Check size={20} color={colors.primary} />
                  ) : i === current ? (
                    <ActivityIndicator size="small" color={colors.primary} />
                  ) : (
                    <View className="h-2 w-2 rounded-full bg-input" />
                  )}
                </View>
                <Text className={`text-body ${i === current ? "font-bold text-foreground" : "text-muted-foreground"}`}>
                  {stage}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <ActivityIndicator size="large" color={colors.primary} style={{ marginTop: 20 }} />
        )}
        {slow ? <Text className="text-body text-muted-foreground text-center mt-5">{slowMessage}</Text> : null}
      </View>
      {actions.slice(0, slow ? undefined : 1).map((a) => (
        <Button key={a.label} variant="outline" icon={a.icon} onPress={a.onPress} className="mt-4">
          {a.label}
        </Button>
      ))}
    </View>
  );
}
