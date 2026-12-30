import type { ComponentProps } from "react";
import { Pressable, Text, View } from "react-native";
import { Tabs } from "expo-router";
import { Camera, Clock, Home, MessageCircle, User } from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import Glass from "./Glass";
import { useOfflineSync } from "@/lib/offlineQueue";
import { tokens, useTheme } from "@/lib/theme";

export const TAB_BAR_HEIGHT = 64;
/** The Log button is round and rises above the bar. */
const LOG_SIZE = 52;
const LOG_RISE = 14;

const ICONS: Record<string, LucideIcon> = {
  index: Home,
  history: Clock,
  scan: Camera,
  chat: MessageCircle,
  profile: User,
};

type TabBarProps = Parameters<NonNullable<ComponentProps<typeof Tabs>["tabBar"]>>[0];

/** Floating bar: an icon over its label, and a raised round button in the middle for the main job, logging a meal. */
export default function FloatingTabBar({
  state,
  descriptors,
  navigation,
  bottom,
}: TabBarProps & { bottom: number }) {
  const { colors } = useTheme();
  const { pending } = useOfflineSync();
  const routes = state.routes.filter((r) => ICONS[r.name]);

  return (
    <View
      pointerEvents="box-none"
      style={{ position: "absolute", left: 16, right: 16, bottom, alignItems: "center" }}
    >
      <Glass radius={TAB_BAR_HEIGHT / 2} style={{ width: "100%", maxWidth: 440, height: TAB_BAR_HEIGHT }}>
        <View accessibilityRole="tablist" className="flex-1 flex-row" style={{ paddingHorizontal: 8 }}>
          {routes.map((route) => {
            const Icon = ICONS[route.name];
            const { title, tabBarAccessibilityLabel } = descriptors[route.key].options;
            const focused = state.routes[state.index].key === route.key;
            const isLog = route.name === "scan";
            const color = focused ? colors.primary : colors.mutedForeground;
            const waiting = route.name === "history" ? pending.length : 0;
            const label = tabBarAccessibilityLabel ?? title;

            const onPress = () => {
              const e = navigation.emit({ type: "tabPress", target: route.key, canPreventDefault: true });
              if (!focused && !e.defaultPrevented) navigation.navigate(route.name, route.params);
            };

            return (
              <Pressable
                key={route.key}
                onPress={onPress}
                accessibilityRole="tab"
                accessibilityLabel={waiting ? `${label}, ${waiting} waiting to sync` : label}
                accessibilityState={{ selected: focused }}
                className="flex-1 items-center justify-end active:opacity-70"
                style={{ paddingBottom: 9 }}
              >
                {isLog ? (
                  <View
                    className="bg-primary items-center justify-center"
                    style={{
                      position: "absolute",
                      top: -LOG_RISE,
                      width: LOG_SIZE,
                      height: LOG_SIZE,
                      borderRadius: LOG_SIZE / 2,
                      boxShadow: "0 4px 12px rgba(0,0,0,0.25)",
                    }}
                  >
                    <Icon size={24} color={colors.primaryForeground} strokeWidth={2.25} />
                  </View>
                ) : (
                  <View style={{ height: 26, justifyContent: "center" }}>
                    <Icon size={24} color={color} strokeWidth={focused ? 2.5 : 2} />
                    {waiting ? (
                      <View
                        className="bg-danger items-center justify-center"
                        style={{ position: "absolute", top: -5, left: 14, minWidth: 18, height: 18, borderRadius: 9, paddingHorizontal: 4 }}
                      >
                        <Text allowFontScaling={false} style={{ fontFamily: tokens.font.bold, fontSize: 12, lineHeight: 16, color: colors.dangerForeground }}>
                          {waiting}
                        </Text>
                      </View>
                    ) : null}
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
      </Glass>
    </View>
  );
}
