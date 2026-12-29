import { useState } from "react";
import { Pressable, Text, View } from "react-native";
import { Cake, Ruler, Scale } from "lucide-react-native";
import type { LucideIcon } from "lucide-react-native";
import Button from "./Button";
import Card from "./Card";
import TextField from "./TextField";
import WheelPicker from "./WheelPicker";
import { parseAge, parseHeightCm, parseWeightKg } from "@/lib/parseInput";
import type { Parsed } from "@/lib/parseInput";
import { useTheme } from "@/lib/theme";
import type { BodyKey, BodyValues } from "@/lib/useBodyStats";
import { useField } from "@/lib/useField";

const STATS: Record<
  BodyKey,
  { label: string; unit: string; icon: LucideIcon; min: number; max: number; parse: (t: string) => Parsed<number | null>; example: string }
> = {
  weight: { label: "Weight", unit: "kg", icon: Scale, min: 30, max: 200, parse: parseWeightKg, example: "e.g. 68.5" },
  height: { label: "Height", unit: "cm", icon: Ruler, min: 100, max: 220, parse: parseHeightCm, example: "e.g. 165" },
  age: { label: "Age", unit: "yrs", icon: Cake, min: 1, max: 120, parse: parseAge, example: "e.g. 62" },
};

/**
 * Compact weight / height / age tiles. Tap a tile for a wheel that saves by
 * itself, or type the number. With no value yet only typing is offered: a
 * wheel would have to start on a guess.
 */
export default function BodyStats({
  values,
  onChange,
  saving,
}: {
  values: BodyValues;
  /** `now` is true for a typed number, false while the wheel is still moving. */
  onChange: (key: BodyKey, v: number, now: boolean) => void;
  saving?: boolean;
}) {
  const { colors } = useTheme();
  const [open, setOpen] = useState<BodyKey | null>(null);
  const [wantsTyping, setTyping] = useState(false);
  const typing = wantsTyping || (open != null && values[open] == null);

  const toggle = (k: BodyKey) => {
    const v = values[k];
    setOpen(open === k ? null : k);
    setTyping(v == null || v < STATS[k].min || v > STATS[k].max);
  };

  return (
    <Card className="mb-4">
      <View className="flex-row -mx-1">
        {(Object.keys(STATS) as BodyKey[]).map((k) => {
          const s = STATS[k];
          const Icon = s.icon;
          const selected = open === k;
          return (
            <Pressable
              key={k}
              onPress={() => toggle(k)}
              accessibilityRole="button"
              accessibilityState={{ expanded: selected }}
              accessibilityLabel={`${s.label}: ${values[k] == null ? "not set" : `${values[k]} ${s.unit}`}`}
              accessibilityHint={selected ? "Closes the editor" : "Opens an editor to change it"}
              className="flex-1 mx-1 active:opacity-80"
            >
              <View className={`rounded-md px-3 py-3 border ${selected ? "border-primary bg-primary-soft" : "border-transparent bg-muted"}`}>
                <View className="flex-row items-center">
                  <Icon size={16} color={colors.mutedForeground} />
                  <Text className="text-caption font-bold text-muted-foreground ml-1">{s.label}</Text>
                </View>
                <Text className="text-title font-bold text-foreground mt-1" numberOfLines={1}>
                  {values[k] ?? "–"}
                  <Text className="text-caption font-normal text-muted-foreground"> {s.unit}</Text>
                </Text>
              </View>
            </Pressable>
          );
        })}
      </View>

      {open && typing ? (
        <TypeValue
          key={open}
          stat={open}
          value={values[open]}
          onSave={(v) => {
            onChange(open, v, true);
            setOpen(null);
          }}
        />
      ) : null}
      {open && !typing ? (
        <View className="mt-4">
          <WheelPicker
            key={open}
            label={STATS[open].label}
            unit={STATS[open].unit}
            value={values[open] ?? STATS[open].min}
            min={STATS[open].min}
            max={STATS[open].max}
            onChange={(v) => onChange(open, v, false)}
          />
          <Button variant="ghost" size="sm" onPress={() => setTyping(true)} className="mt-2">
            Type the number instead
          </Button>
        </View>
      ) : null}

      <Text className="text-caption text-muted-foreground mt-3 text-right" accessibilityLiveRegion="polite">
        {saving ? "Saving…" : open && !typing ? "Saves automatically" : open ? "Tap Save when done" : "Tap a value to change it"}
      </Text>
    </Card>
  );
}

function TypeValue({ stat, value, onSave }: { stat: BodyKey; value: number | null; onSave: (v: number) => void }) {
  const { label, unit, parse, example } = STATS[stat];
  const field = useField(
    (t): Parsed<number | null> => (t.trim() ? parse(t) : { ok: false, error: `Type your ${label.toLowerCase()} first.` }),
    value
  );
  const save = () => {
    if (field.check() && field.value != null) onSave(field.value);
  };
  return (
    <View className="mt-4">
      <TextField
        label={label}
        suffix={unit}
        placeholder={example}
        keyboardType={stat === "age" ? "number-pad" : "decimal-pad"}
        returnKeyType="done"
        onSubmitEditing={save}
        {...field.props}
      />
      <Button onPress={save}>{`Save ${label.toLowerCase()}`}</Button>
    </View>
  );
}
