import type { ComponentProps } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Tabs } from "expo-router";
import { BlurView } from "expo-blur";
import { Camera, Clock, Home, MessageCircle, User } from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import { tokens, useTheme } from "@/lib/theme";

export const TAB_BAR_HEIGHT = 68;
const RADIUS = TAB_BAR_HEIGHT / 2;

const ICONS: Record<string, LucideIcon> = {
  index: Home,
  history: Clock,
  scan: Camera,
  chat: MessageCircle,
  profile: User,
};

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

/** Detached, frosted pill over the content. Labels stay on: many users are older. */
export default function FloatingTabBar({
  state,
  descriptors,
  navigation,
  bottom,
}: TabBarProps & { bottom: number }) {
  const { colors, scheme } = useTheme();

  return (
    <View
      pointerEvents="box-none"
      style={{ position: "absolute", left: 16, right: 16, bottom, alignItems: "center" }}
    >
      <View
        accessibilityRole="tablist"
        className="w-full border border-border"
        style={{
          height: TAB_BAR_HEIGHT,
          maxWidth: 440,
          borderRadius: RADIUS,
          boxShadow: `0 8px 24px rgba(0,0,0,${scheme === "dark" ? 0.4 : 0.12})`,
        }}
      >
        <View style={[StyleSheet.absoluteFill, { borderRadius: RADIUS, overflow: "hidden" }]}>
          <BlurView
            intensity={50}
            tint={scheme}
            experimentalBlurMethod="dimezisBlurView"
            style={StyleSheet.absoluteFill}
          />
          {/* Keeps labels readable over any photo or card scrolling below. */}
          <View className="bg-card" style={[StyleSheet.absoluteFill, { opacity: 0.82 }]} />
        </View>

        <View className="flex-1 flex-row" style={{ padding: 5 }}>
          {state.routes.map((route, i) => {
            const Icon = ICONS[route.name];
            if (!Icon) return null;
            const { title, tabBarAccessibilityLabel } = descriptors[route.key].options;
            const focused = state.index === i;
            const isLog = route.name === "scan";
            const color = focused || isLog ? colors.primary : colors.mutedForeground;

            const onPress = () => {
              const e = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!focused && !e.defaultPrevented) navigation.navigate(route.name, route.params);
            };

            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                accessibilityRole="tab"
                accessibilityLabel={tabBarAccessibilityLabel ?? title}
                accessibilityState={{ selected: focused }}
                className={`flex-1 items-center justify-center active:opacity-70 ${focused ? "bg-primary-soft" : ""}`}
                style={{ borderRadius: RADIUS - 6 }}
              >
                {isLog ? (
                  <View
                    className="bg-primary items-center justify-center"
                    style={{ width: 48, height: 30, borderRadius: 15 }}
                  >
                    <Icon size={20} color={colors.primaryForeground} />
                  </View>
                ) : (
                  <View style={{ height: 30, justifyContent: "center" }}>
                    <Icon size={22} color={color} />
                  </View>
                )}
                {/* Fixed size so five labels always fit; the bar itself is large. */}
                <Text
                  allowFontScaling={false}
                  numberOfLines={1}
                  style={{ fontFamily: tokens.font.bold, fontSize: 14, lineHeight: 18, color }}
                >
                  {title}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>
    </View>
  );
}
