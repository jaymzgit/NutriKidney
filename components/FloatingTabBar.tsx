import { useEffect, useState } from "react";
import type { ComponentProps } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, { useAnimatedStyle, useReducedMotion, useSharedValue, withSpring } from "react-native-reanimated";
import { Tabs } from "expo-router";
import { Camera, Clock, Home, MessageCircle, User } from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import Glass from "./Glass";
import { tokens, useTheme } from "@/lib/theme";

export const TAB_BAR_HEIGHT = 72;
const PAD = 8;

const ICONS: Record<string, LucideIcon> = {
  index: Home,
  history: Clock,
  scan: Camera,
  chat: MessageCircle,
  profile: User,
};

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

/** Floating glass bar: an icon over its label, and a highlight that slides to the open tab. */
export default function FloatingTabBar({
  state,
  descriptors,
  navigation,
  bottom,
}: TabBarProps & { bottom: number }) {
  const { colors } = useTheme();
  const reduced = useReducedMotion();
  const routes = state.routes.filter((r) => ICONS[r.name]);
  const active = routes.findIndex((r) => r.key === state.routes[state.index].key);
  const [width, setWidth] = useState(0);
  const slot = (width - PAD * 2) / routes.length;

  const x = useSharedValue(0);
  useEffect(() => {
    const to = active * slot;
    x.value = reduced || !x.value ? to : withSpring(to, { damping: 20, stiffness: 220, mass: 0.7 });
  }, [active, slot, reduced, x]);
  const slide = useAnimatedStyle(() => ({ transform: [{ translateX: x.value }] }));

  return (
    <View
      pointerEvents="box-none"
      style={{ position: "absolute", left: 16, right: 16, bottom, alignItems: "center" }}
    >
      <Glass radius={TAB_BAR_HEIGHT / 2} style={{ width: "100%", maxWidth: 440, height: TAB_BAR_HEIGHT }}>
        <View
          accessibilityRole="tablist"
          className="flex-1 flex-row"
          style={{ padding: PAD }}
          onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
        >
          {width > 0 && routes[active]?.name !== "scan" ? (
            <Animated.View
              style={[
                { backgroundColor: colors.primarySoft, position: "absolute", top: PAD, left: PAD, width: slot, height: TAB_BAR_HEIGHT - PAD * 2, borderRadius: 28 },
                slide,
              ]}
            />
          ) : null}
          {routes.map((route, i) => {
            const Icon = ICONS[route.name];
            const { title, tabBarAccessibilityLabel } = descriptors[route.key].options;
            const focused = active === i;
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
                className="flex-1 items-center justify-center active:opacity-70"
              >
                {isLog ? (
                  <View
                    className="bg-primary items-center justify-center"
                    style={{ width: 48, height: 32, borderRadius: 16 }}
                  >
                    <Icon size={20} color={colors.primaryForeground} strokeWidth={2.25} />
                  </View>
                ) : (
                  <View style={{ height: 32, justifyContent: "center" }}>
                    <Icon size={24} color={color} strokeWidth={focused ? 2.5 : 2} />
                  </View>
                )}
                {/* Fixed size so five labels always fit; the bar itself is large. */}
                <Text
                  allowFontScaling={false}
                  numberOfLines={1}
                  style={{ fontFamily: tokens.font.bold, fontSize: 14, lineHeight: 20, color }}
                >
                  {title}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Glass>
    </View>
  );
}
