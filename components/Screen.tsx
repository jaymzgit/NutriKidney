import React from "react";
import { ScrollView, View } from "react-native";
import type { RefreshControlProps, ScrollViewProps } from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import type { Edge } from "react-native-safe-area-context";
import { useTabBar } from "@/lib/tabBar";
import KeyboardAvoider from "./KeyboardAvoider";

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
  const insets = useSafeAreaInsets();
  // Inside the tabs, content scrolls under the floating bar and must clear it.
  const bottom = useTabBar().space || insets.bottom;
  return (
    <SafeAreaView className="flex-1 bg-background" edges={edges}>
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
            contentContainerStyle={{ paddingHorizontal: 16, paddingBottom: 24 + (footer ? 0 : bottom) }}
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
          <View className="px-[16px] pt-3 bg-background border-t border-border" style={{ paddingBottom: 12 + bottom }}>
            <View className="w-full max-w-[560px] self-center">{footer}</View>
          </View>
        ) : null}
      </KeyboardAvoider>
    </SafeAreaView>
  );
}
