import { memo, useCallback, useRef } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import type { NativeScrollEvent, NativeSyntheticEvent } from "react-native";
import { useTheme } from "@/lib/theme";

const ITEM_H = 48;
const VISIBLE = 5;
const PAD = ((VISIBLE - 1) / 2) * ITEM_H;

/** Memoised so only the rows near the centre re-render while the wheel spins. */
const Row = memo(function Row({
  value,
  distance,
  onPress,
}: {
  value: number;
  distance: number;
  onPress: (v: number) => void;
}) {
  return (
    <Pressable
      onPress={() => onPress(value)}
      style={{ height: ITEM_H, opacity: distance > 1 ? 0.6 : 1 }}
      className="items-center justify-center"
    >
      <Text
        className={
          distance === 0
            ? "text-title font-bold text-primary"
            : "text-body text-muted-foreground"
        }
      >
        {value}
      </Text>
    </Pressable>
  );
});

/**
 * Vertical wheel, like setting an iPhone alarm: spin it, or tap a number to move to it.
 * Reports every change; the caller debounces saving.
 * `value` sets the starting position only.
 */
export default function WheelPicker({
  label,
  unit,
  value,
  min,
  max,
  onChange,
}: {
  label: string;
  unit: string;
  value: number;
  min: number;
  max: number;
  onChange: (v: number) => void;
}) {
  const { reduceMotion } = useTheme();
  const scrollRef = useRef<ScrollView>(null);
  const placed = useRef(false);

  const clamp = (v: number) => Math.max(min, Math.min(max, Math.round(v)));
  const current = clamp(value);

  const goTo = useCallback(
    (v: number, animated = !reduceMotion) =>
      scrollRef.current?.scrollTo({ y: (v - min) * ITEM_H, animated }),
    [min, reduceMotion]
  );
  const select = useCallback((v: number) => goTo(v), [goTo]);

  const onScroll = (e: NativeSyntheticEvent<NativeScrollEvent>) => {
    if (!placed.current) return;
    const v = clamp(min + e.nativeEvent.contentOffset.y / ITEM_H);
    if (v !== current) onChange(v);
  };

  const rows = [];
  for (let v = min; v <= max; v++) {
    rows.push(<Row key={v} value={v} distance={Math.min(2, Math.abs(v - current))} onPress={select} />);
  }

  return (
    <View
      accessible
      accessibilityRole="adjustable"
      accessibilityLabel={label}
      accessibilityValue={{ text: `${current} ${unit}` }}
      accessibilityActions={[{ name: "increment" }, { name: "decrement" }]}
      onAccessibilityAction={(e) =>
        goTo(clamp(current + (e.nativeEvent.actionName === "increment" ? 1 : -1)))
      }
      style={{ height: ITEM_H * VISIBLE }}
    >
      <View
        pointerEvents="none"
        className="absolute left-0 right-0 rounded-md bg-primary-soft"
        style={{ top: PAD, height: ITEM_H }}
      />
      <ScrollView
        ref={scrollRef}
        showsVerticalScrollIndicator={false}
        snapToInterval={ITEM_H}
        decelerationRate="fast"
        scrollEventThrottle={16}
        onScroll={onScroll}
        onContentSizeChange={() => {
          if (placed.current) return;
          goTo(current, false);
          placed.current = true;
        }}
        nestedScrollEnabled
        contentContainerStyle={{ paddingVertical: PAD }}
      >
        {rows}
      </ScrollView>
      <View
        pointerEvents="none"
        className="absolute left-0 right-0 items-center justify-center"
        style={{ top: PAD, height: ITEM_H }}
      >
        <Text className="text-body text-muted-foreground" style={{ marginLeft: 104 }}>
          {unit}
        </Text>
      </View>
    </View>
  );
}
