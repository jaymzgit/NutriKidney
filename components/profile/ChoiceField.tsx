import { Pressable, Text, View } from "react-native";
import Chip from "@/components/Chip";
import type { Option } from "@/lib/profileInput";

/**
 * One pick-one question: what we ask, why, the options, and a way to take the
 * answer back. Nothing is ever preselected.
 */
export default function ChoiceField<T extends string | boolean>({
  label,
  why,
  options,
  value,
  onChange,
  className = "",
  chipClassName = "",
}: {
  label: string;
  why: string;
  options: Option<T>[];
  value: T | null;
  onChange: (v: T | null) => void;
  className?: string;
  chipClassName?: string;
}) {
  return (
    <View className={className}>
      <Text className="text-body font-bold text-foreground" accessibilityRole="header">
        {label}
      </Text>
      <Text className="text-caption text-muted-foreground mt-1 mb-3">{why}</Text>
      <View className="flex-row flex-wrap" accessibilityRole="radiogroup" accessibilityLabel={label}>
        {options.map((o) => (
          <Chip
            key={String(o.value)}
            label={o.label}
            selected={value === o.value}
            onPress={() => onChange(o.value)}
            className={chipClassName}
          />
        ))}
        {value != null ? (
          <Pressable
            onPress={() => onChange(null)}
            accessibilityRole="button"
            accessibilityLabel={`Clear answer: ${label}`}
            className="min-h-touch px-3 mb-2 justify-center active:opacity-70"
          >
            <Text className="text-body font-bold text-primary">Clear</Text>
          </Pressable>
        ) : null}
      </View>
    </View>
  );
}
