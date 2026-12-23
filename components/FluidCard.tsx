import { Pressable, Text, View } from "react-native";
import { Droplets, Undo2 } from "lucide-react-native";
import Card from "./Card";
import SectionTitle from "./SectionTitle";
import { useTheme } from "@/lib/theme";
import { QUICK_ADD_ML } from "@/lib/fluids";

/** Water / fluid tracker with quick-add buttons and undo. */
export default function FluidCard({
  total,
  goal,
  count,
  onAdd,
  onUndo,
}: {
  total: number;
  goal: number;
  count: number;
  onAdd: (ml: number) => void;
  onUndo: () => void;
}) {
  const { colors } = useTheme();
  const ratio = goal > 0 ? total / goal : 0;
  const over = ratio > 1;

  return (
    <Card className="mb-4">
      <SectionTitle
        icon={Droplets}
        tone="fluid"
        title="Fluids today"
        action={
          count > 0 ? (
            <Pressable
              onPress={onUndo}
              accessibilityRole="button"
              accessibilityLabel="Undo last drink"
              className="flex-row items-center min-h-touch px-2 active:opacity-70"
            >
              <Undo2 size={18} color={colors.mutedForeground} />
              <Text className="text-caption font-bold text-muted-foreground ml-1">Undo</Text>
            </Pressable>
          ) : undefined
        }
      />
      <View className="flex-row items-baseline mb-2" accessible accessibilityLabel={`${total} of ${goal} millilitres`}>
        <Text className="text-display font-bold text-fluid">{total}</Text>
        <Text className="text-body text-muted-foreground ml-1">/ {goal} mL</Text>
      </View>
      <View className="h-4 bg-fluid-soft rounded-full overflow-hidden">
        <View
          style={{
            width: `${Math.min(1, ratio) * 100}%`,
            height: "100%",
            borderRadius: 999,
            backgroundColor: over ? colors.caution : colors.fluid,
          }}
        />
      </View>
      <Text className={`text-caption mt-2 ${over ? "text-caution font-bold" : "text-muted-foreground"}`}>
        {over
          ? "Over your fluid goal — check with your care team if you're unsure."
          : "Includes soup, tea, ice and jelly. Your care team sets your goal."}
      </Text>
      <View className="flex-row mt-3 -mx-1">
        {QUICK_ADD_ML.map((ml) => (
          <Pressable
            key={ml}
            onPress={() => onAdd(ml)}
            accessibilityRole="button"
            accessibilityLabel={`Add ${ml} millilitres`}
            className="flex-1 mx-1 min-h-touch rounded-md bg-fluid-soft items-center justify-center active:opacity-70"
          >
            <Text className="text-body font-bold text-fluid">+{ml} mL</Text>
          </Pressable>
        ))}
      </View>
    </Card>
  );
}
