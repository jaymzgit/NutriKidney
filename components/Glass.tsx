import React from "react";
import { Platform, StyleSheet, View } from "react-native";
import type { StyleProp, ViewStyle } from "react-native";
import { useTheme } from "@/lib/theme";

/**
 * A pane of glass for things that float: the bottom bar, sidebar and search.
 * Browsers blur what is behind it. Phones get a denser tint instead, because a
 * live blur redraws on every scroll frame. Reading surfaces stay solid (Card).
 */
export default function Glass({
  children,
  radius = 24,
  style,
}: {
  children?: React.ReactNode;
  radius?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const { scheme } = useTheme();
  const web = Platform.OS === "web";
  const blur = web ? ({ backdropFilter: "blur(24px) saturate(160%)" } as unknown as ViewStyle) : null;
  return (
    <View
      style={[{ borderRadius: radius, boxShadow: `0 8px 32px rgba(0,0,0,${scheme === "dark" ? 0.45 : 0.14})` }, style]}
    >
      <View style={[StyleSheet.absoluteFill, { borderRadius: radius, overflow: "hidden" }, blur]}>
        <View className="bg-card" style={[StyleSheet.absoluteFill, { opacity: web ? 0.9 : 0.97 }]} />
        {/* Light catching the top edge. */}
        <View
          style={[
            StyleSheet.absoluteFill,
            {
              borderRadius: radius,
              borderWidth: 1,
              borderColor: scheme === "dark" ? "rgba(255,255,255,0.14)" : "rgba(255,255,255,0.9)",
            },
          ]}
        />
      </View>
      {children}
    </View>
  );
}
