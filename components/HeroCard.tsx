import React from "react";
import { StyleSheet, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Rect, Stop } from "react-native-svg";
import { useTheme } from "@/lib/theme";

/**
 * Feature card for the top of Home and Profile: normal card colours and text,
 * with a gradient strip along the top and a soft colour wash behind.
 */
export default function HeroCard({
  children,
  className = "mb-4",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const { colors, shadow, scheme } = useTheme();
  // Hero tokens are deep in dark mode, so the wash needs more opacity there.
  const wash = scheme === "dark" ? 0.5 : 0.1;
  return (
    <View className={`rounded-lg bg-card border border-border ${className}`} style={shadow}>
      <View className="rounded-lg overflow-hidden p-5 pt-6">
        <View pointerEvents="none" style={StyleSheet.absoluteFill}>
          <Svg width="100%" height="100%">
            <Defs>
              <LinearGradient id="wash" x1="0" y1="0" x2="1" y2="1">
                <Stop offset="0" stopColor={colors.heroFrom} stopOpacity={wash} />
                <Stop offset="1" stopColor={colors.heroTo} stopOpacity={wash * 0.6} />
              </LinearGradient>
              <LinearGradient id="strip" x1="0" y1="0" x2="1" y2="0">
                <Stop offset="0" stopColor={colors.primary} />
                <Stop offset="0.5" stopColor={colors.fluid} />
                <Stop offset="1" stopColor={colors.potassium} />
              </LinearGradient>
            </Defs>
            <Rect width="100%" height="100%" fill="url(#wash)" />
            <Circle cx="96%" cy="4%" r={80} fill={colors.fluid} fillOpacity={0.1} />
            <Circle cx="2%" cy="100%" r={60} fill={colors.gold} fillOpacity={0.1} />
            <Rect width="100%" height={6} fill="url(#strip)" />
          </Svg>
        </View>
        {children}
      </View>
    </View>
  );
}
