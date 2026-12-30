import { Pressable, Text, View } from "react-native";
import { Undo2 } from "lucide-react-native";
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
    <Card className="mb-3">
      <SectionTitle
        title="Fluids today"
        className={count > 0 ? "-my-2" : "mb-2"}
        action={
          <>
          <Text className="text-body font-bold text-foreground" accessibilityLabel={`${total} of ${goal} millilitres`}>
            {total}
            <Text className="font-normal text-muted-foreground"> / {goal} mL</Text>
          </Text>
          {count > 0 ? (
            <Pressable
              onPress={onUndo}
              accessibilityRole="button"
              accessibilityLabel="Undo last drink"
              className="h-12 w-12 -mr-3 items-center justify-center active:opacity-70"
            >
              <Undo2 size={18} color={colors.mutedForeground} />
            </Pressable>
          ) : null}
          </>
        }
      />
      <View className={`h-2 bg-muted rounded-full overflow-hidden ${count > 0 ? "mt-1" : ""}`}>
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
          ? "Over your fluid goal. Check with your care team if you're unsure."
          : "Count soup, tea, ice and jelly too."}
      </Text>
      <View className="flex-row mt-2 -mx-1">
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
