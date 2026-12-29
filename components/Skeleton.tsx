import React, { useEffect } from "react";
import { View } from "react-native";
import Animated, {
  Easing, cancelAnimation, useAnimatedStyle, useReducedMotion, useSharedValue, withRepeat, withTiming,
} from "react-native-reanimated";

/**
 * Placeholder shapes for content that is on its way. Wrap `Bone`s in one
 * `Skeleton` laid out like the real screen, so nothing jumps when it arrives.
 * First load only: keep showing old content while refreshing.
 */
export default function Skeleton({ label, children }: { label: string; children: React.ReactNode }) {
  const reduced = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (reduced) return;
    opacity.value = withRepeat(withTiming(0.5, { duration: 800, easing: Easing.inOut(Easing.ease) }), -1, true);
    return () => cancelAnimation(opacity);
  }, [opacity, reduced]);
  const style = useAnimatedStyle(() => ({ opacity: opacity.value }));
  return (
    <View accessible accessibilityRole="progressbar" accessibilityLabel={label} accessibilityLiveRegion="polite">
      <Animated.View style={style}>{children}</Animated.View>
    </View>
  );
}

/** One grey shape. Size it with classes: <Bone className="h-5 w-2/3" />. */
export function Bone({ className = "" }: { className?: string }) {
  return <View className={`rounded-sm bg-border ${className}`} />;
}

/** Rows shaped like a meal or recipe card: picture, title, one line of detail. */
export function CardListSkeleton({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <Skeleton label={label}>
      {Array.from({ length: rows }, (_, i) => (
        <View key={i} className="flex-row items-center bg-card rounded-md border border-border p-5 mb-3">
          <Bone className="h-14 w-14 rounded-full" />
          <View className="flex-1 ml-4">
            <Bone className="h-5 w-2/3" />
            <Bone className="h-4 w-full mt-3" />
          </View>
        </View>
      ))}
    </Skeleton>
  );
}
