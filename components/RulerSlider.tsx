import { useEffect, useRef, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { Minus, Plus } from "lucide-react-native";
import { useTheme } from "@/lib/theme";

const TICK = 12; // px per unit

/**
 * Horizontal snap ruler: drag to pick a value in `step`s, or use −/+.
 * Long ticks with labels every 10 steps (or `labelEvery`).
 * Reports every change; the caller debounces saving.
 */
export default function RulerSlider({
  label,
  unit,
  value,
  min,
  max,
  step = 1,
  labelEvery = 10,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  /** Label a long tick every N steps. */
  labelEvery?: number;
  onChange: (v: number) => void;
}) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const scrollRef = useRef<ScrollView>(null);
  // Last value this ruler produced by scrolling — skip scrolling back to it.
  const fromScroll = useRef<number | null>(null);

  const clamp = (v: number) => Math.max(min, Math.min(max, min + Math.round((v - min) / step) * step));
  const current = clamp(value);

  useEffect(() => {
    if (!width || fromScroll.current === current) return;
    scrollRef.current?.scrollTo({ x: ((current - min) / step) * TICK, animated: fromScroll.current !== null });
    fromScroll.current = null;
  }, [current, width, min]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const v = clamp(min + (e.nativeEvent.contentOffset.x / TICK) * step);
    if (v !== current) {
      fromScroll.current = v;
      onChange(v);
    }
  };

  const nudge = (d: number) => {
    const v = clamp(current + d * step);
    if (v !== current) onChange(v);
  };

  const ticks = [];
  for (let i = 0; min + i * step <= max; i++) {
    const v = min + i * step;
    const major = (v / step) % labelEvery === 0;
    const mid = (v / step) % (labelEvery / 2) === 0;
    ticks.push(
      <View key={v} style={{ width: TICK }} className="items-center">
        <View
          style={{
            width: major ? 3 : 2,
            height: major ? 28 : mid ? 20 : 12,
            borderRadius: 2,
            backgroundColor: major ? colors.foreground : colors.input,
          }}
        />
        {major ? (
          // Wider than its tick, so the box is a View: a one-line Text is cut to the tick's width on web.
          <View style={{ width: 56 }} className="items-center mt-1">
            <Text numberOfLines={1} className="text-caption text-muted-foreground">{v}</Text>
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: `${current} ${unit}` }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) => nudge(e.nativeEvent.actionName === "increment" ? 1 : -1)}
      className="flex-row items-center"
    >
      <Pressable
        onPress={() => nudge(-1)}
        accessibilityLabel={`Decrease ${label.toLowerCase()}`}
        className="h-12 w-12 rounded-full bg-primary-soft items-center justify-center active:opacity-70"
      >
        <Minus size={20} color={colors.primary} />
      </Pressable>

      <View className="flex-1 mx-2 h-16" onLayout={(e) => setWidth(e.nativeEvent.layout.width)}>
        {width > 0 ? (
          <ScrollView
            ref={scrollRef}
            horizontal
            showsHorizontalScrollIndicator={false}
            snapToInterval={TICK}
            decelerationRate="fast"
            scrollEventThrottle={16}
            onScroll={onScroll}
            nestedScrollEnabled
            contentContainerStyle={{ paddingHorizontal: width / 2 - TICK / 2, paddingTop: 4 }}
          >
            {ticks}
          </ScrollView>
        ) : null}
        {/* Centre marker */}
        <View
          pointerEvents="none"
          className="absolute top-0 bottom-7 rounded-full bg-primary"
          style={{ left: width / 2 - 2, width: 4 }}
        />
      </View>

      <Pressable
        onPress={() => nudge(1)}
        accessibilityLabel={`Increase ${label.toLowerCase()}`}
        className="h-12 w-12 rounded-full bg-primary-soft items-center justify-center active:opacity-70"
      >
        <Plus size={20} color={colors.primary} />
      </Pressable>
    </View>
  );
}
