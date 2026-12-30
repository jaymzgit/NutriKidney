import React, { useState } from "react";
import { ScrollView, View } from "react-native";
import type { RefreshControlProps, ScrollViewProps } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import type { Edge } from "react-native-safe-area-context";
import { useTabBar } from "@/lib/tabBar";
import { useIsFocused } from "@react-navigation/native";
import { StatusBar } from "expo-status-bar";
import { useTheme } from "@/lib/theme";
import AmbientLight from "./AmbientLight";
import KeyboardAvoider from "./KeyboardAvoider";

type Props = {
  children: React.ReactNode;
  /** Fixed above the scrolling content. */
  header?: React.ReactNode;
  /** Edge to edge at the top, under the status bar. Scrolls away with the content. */
  hero?: React.ReactNode;
  /** Sticky at the bottom — the thumb zone for primary actions. */
  footer?: React.ReactNode;
  /** Set false for screens that manage their own scrolling (e.g. chat). */
  scroll?: boolean;
  refreshControl?: React.ReactElement<RefreshControlProps>;
  edges?: Edge[];
  scrollRef?: React.Ref<ScrollView>;
  onContentSizeChange?: ScrollViewProps["onContentSizeChange"];
};

/** Standard screen shell: safe area, keyboard avoidance, responsive max width. */
export default function Screen({
  children,
  header,
  hero,
  footer,
  scroll = true,
  refreshControl,
  edges = hero ? [] : ["top"],
  scrollRef,
  onContentSizeChange,
}: Props) {
  const insets = useSafeAreaInsets();
  // Inside the tabs, content scrolls under the floating bar and must clear it.
  const tabs = useTabBar().space;
  const bottom = tabs || insets.bottom;
  // Over the hero the status bar is light. Once it has scrolled away, a strip keeps the clock readable.
  const [past, setPast] = useState(false);
  const [heroHeight, setHeroHeight] = useState(0);
  const { scheme } = useTheme();
  const focused = useIsFocused();
  return (
    <SafeAreaView className="flex-1 bg-background" edges={edges}>
      <AmbientLight />
      {hero && focused ? <StatusBar style={past && scheme === "light" ? "dark" : "light"} /> : null}
      <KeyboardAvoider>
        {header ? (
          <View className="px-[16px] pt-2 w-full max-w-[592px] self-center">
            {header}
          </View>
        ) : null}
        {scroll ? (
          <ScrollView
            ref={scrollRef}
            className="flex-1"
            contentContainerStyle={{ paddingBottom: 20 + (footer ? 0 : bottom) }}
            scrollEventThrottle={64}
            onScroll={hero ? (e) => setPast(e.nativeEvent.contentOffset.y > heroHeight - insets.top - 24) : undefined}
            keyboardShouldPersistTaps="handled"
            refreshControl={refreshControl}
            onContentSizeChange={onContentSizeChange}
          >
            {hero ? <View onLayout={(e) => setHeroHeight(e.nativeEvent.layout.height)}>{hero}</View> : null}
            <View className="w-full max-w-[592px] self-center px-[16px]">{children}</View>
          </ScrollView>
        ) : (
          <View className="flex-1 w-full max-w-[560px] self-center">
            {children}
          </View>
        )}
        {/* The raised Log button needs a little more room than the bar. */}
        {footer ? (
          <View className="px-[16px] pt-2 bg-background border-t border-border" style={{ paddingBottom: (tabs ? 22 : 12) + bottom }}>
            <View className="w-full max-w-[560px] self-center">{footer}</View>
          </View>
        ) : null}
      </KeyboardAvoider>
      {hero && past ? <View className="absolute top-0 left-0 right-0 bg-background" style={{ height: insets.top }} /> : null}
    </SafeAreaView>
  );
}
