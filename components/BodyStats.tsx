import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Cake, Ruler, Scale } from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import Card from "./Card";
import RulerSlider from "./RulerSlider";
import { useTheme } from "@/lib/theme";
import type { Palette } from "@/lib/theme";

type Key = "weight" | "height" | "age";

const STATS: Record<Key, { label: string; unit: string; icon: LucideIcon; tone: keyof Palette; min: number; max: number; fallback: number }> = {
  weight: { label: "Weight", unit: "kg", icon: Scale, tone: "sodium", min: 30, max: 200, fallback: 60 },
  height: { label: "Height", unit: "cm", icon: Ruler, tone: "potassium", min: 100, max: 220, fallback: 165 },
  age: { label: "Age", unit: "yrs", icon: Cake, tone: "phosphorus", min: 1, max: 120, fallback: 30 },
};

/**
 * Compact weight / height / age tiles. Tap a tile to open a ruler for it;
 * values save automatically (the parent debounces).
 */
export default function BodyStats({
  values,
  onChange,
  saving,
}: {
  values: Record<Key, string>;
  onChange: (key: Key, v: string) => void;
  saving?: boolean;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState<Key | null>(null);

  return (
    <Card className="mb-4">
      <View className="flex-row -mx-1">
        {(Object.keys(STATS) as Key[]).map((k) => {
          const s = STATS[k];
          const Icon = s.icon;
          const selected = open === k;
          return (
            <Pressable
              key={k}
              onPress={() => setOpen(selected ? null : k)}
              accessibilityRole="button"
              accessibilityState={{ expanded: selected }}
              accessibilityLabel={`${s.label}: ${values[k] || "not set"} ${s.unit}`}
              accessibilityHint={selected ? "Closes the ruler" : "Opens a ruler to change it"}
              className="flex-1 mx-1 active:opacity-80"
            >
              <View
                className={`rounded-md px-3 py-3 border-2 ${selected ? "border-primary bg-primary-soft" : "border-transparent bg-muted"}`}
              >
                <View className="flex-row items-center">
                  <Icon size={16} color={colors[s.tone]} strokeWidth={2.5} />
                  <Text className="text-caption font-bold text-muted-foreground ml-1">{s.label}</Text>
                </View>
                <Text className="text-title font-bold text-foreground mt-1" numberOfLines={1}>
                  {values[k] || "–"}
                  <Text className="text-caption font-normal text-muted-foreground"> {s.unit}</Text>
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {open ? (
        <View className="mt-4">
          <RulerSlider
            key={open}
            label={STATS[open].label}
            unit={STATS[open].unit}
            value={Number(values[open]) || STATS[open].fallback}
            min={STATS[open].min}
            max={STATS[open].max}
            onChange={(v) => onChange(open, String(v))}
          />
        </View>
      ) : null}

      <Text className="text-caption text-muted-foreground mt-3 text-right">
        {saving ? "Saving…" : open ? "Saves automatically" : "Tap a value to change it"}
      </Text>
    </Card>
  );
}
