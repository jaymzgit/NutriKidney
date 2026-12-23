import React from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import Svg, { Circle, Defs, RadialGradient, Stop } from "react-native-svg";
import type { RefreshControlProps, ScrollViewProps } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import type { Edge } from "react-native-safe-area-context";
import { useTheme } from "@/lib/theme";

type Props = {
  children: React.ReactNode;
  /** Fixed above the scrolling content. */
  header?: React.ReactNode;
  /** Sticky at the bottom — the thumb zone for primary actions. */
  footer?: React.ReactNode;
  /** Set false for screens that manage their own scrolling (e.g. chat). */
  scroll?: boolean;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  edges?: Edge[];
  scrollRef?: React.Ref<ScrollView>;
  onContentSizeChange?: ScrollViewProps["onContentSizeChange"];
};

/** Soft colour glows behind the content — gives translucent surfaces something to sit on. */
function Backdrop() {
  const { colors, scheme } = useTheme();
  const o = scheme === "dark" ? 0.09 : 0.16;
  const blobs = [
    { id: "a", color: colors.primary, cx: "0%", cy: "0%", r: 260 },
    { id: "b", color: colors.potassium, cx: "100%", cy: "6%", r: 220 },
    { id: "c", color: colors.fluid, cx: "100%", cy: "70%", r: 240 },
  ];
  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      <Svg width="100%" height="100%">
        <Defs>
          {blobs.map((b) => (
            <RadialGradient key={b.id} id={b.id}>
              <Stop offset="0" stopColor={b.color} stopOpacity={o} />
              <Stop offset="1" stopColor={b.color} stopOpacity={0} />
            </RadialGradient>
          ))}
        </Defs>
        {blobs.map((b) => (
          <Circle key={b.id} cx={b.cx} cy={b.cy} r={b.r} fill={`url(#${b.id})`} />
        ))}
      </Svg>
    </View>
  );
}

/** Standard screen shell: safe area, keyboard avoidance, responsive max width. */
export default function Screen({
  children,
  header,
  footer,
  scroll = true,
  refreshControl,
  edges = ["top"],
  scrollRef,
  onContentSizeChange,
}: Props) {
  return (
    <SafeAreaView className="flex-1 bg-background" edges={edges}>
      <Backdrop />
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : undefined}
        className="flex-1"
      >
        {header ? (
          <View className="px-4 pt-2 w-full max-w-[592px] self-center">
            {header}
          </View>
        ) : null}
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            className="flex-1"
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 }}
            keyboardShouldPersistTaps="handled"
            refreshControl={refreshControl}
            onContentSizeChange={onContentSizeChange}
          >
            <View className="w-full max-w-[560px] self-center">{children}</View>
          </ScrollView>
        ) : (
          <View className="flex-1 w-full max-w-[560px] self-center">
            {children}
          </View>
        )}
        {footer ? (
          <View className="px-4 pt-3 pb-3 bg-background/95 border-t border-border">
            <View className="w-full max-w-[560px] self-center">{footer}</View>
          </View>
        ) : null}
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
