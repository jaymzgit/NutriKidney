import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { CircleAlert, Minus, Plus } from "lucide-react-native";
import Chip from "@/components/Chip";
import IconButton from "@/components/IconButton";
import { useTheme } from "@/lib/theme";
import type { CartItem } from "./cart";
import { foodByName } from "./foods";
import { portionError, type Cart } from "./useCart";

const SIZES = [
  { label: "Half", factor: 0.5 },
  { label: "Standard", factor: 1 },
  { label: "Double", factor: 2 },
];

function Stepper({ label, onMinus, onPlus, children }: {
  label: string;
  onMinus: () => void;
  onPlus: () => void;
  children: React.ReactNode;
}) {
  return (
    <View className="bg-muted rounded-sm p-2">
      <Text className="text-caption text-muted-foreground text-center">{label}</Text>
      <View className="flex-row items-center justify-between mt-1">
        <IconButton icon={Minus} soft tone="primary" accessibilityLabel={`Less ${label.toLowerCase()}`} onPress={onMinus} />
        {children}
        <IconButton icon={Plus} soft tone="primary" accessibilityLabel={`More ${label.toLowerCase()}`} onPress={onPlus} />
      </View>
    </View>
  );
}

/** Portion (tap a size, use − and +, or type it) and number of servings. */
export default function PortionControls({ item, cart }: { item: CartItem; cart: Cart }) {
  const { colors, textScale } = useTheme();
  const [showError, setShowError] = useState(item.portionText != null);
  const error = portionError(item);
  const standard = foodByName(item.name)?.portion_g;

  return (
    <View>
      <View className="flex-row flex-wrap" style={{ gap: 12 }}>
        <View className="flex-1" style={{ minWidth: 170 * textScale }}>
          <Stepper
            label="Portion"
            onMinus={() => cart.setPortion(item.id, item.portion_g - 5)}
            onPlus={() => cart.setPortion(item.id, item.portion_g + 5)}
          >
            <TextInput
              value={item.portionText ?? `~${Math.round(item.portion_g)} g`}
              onChangeText={(t) => cart.typePortion(item.id, t)}
              onBlur={() => {
                setShowError(!!error);
                cart.endPortion(item.id);
              }}
              selectTextOnFocus
              keyboardType="decimal-pad"
              returnKeyType="done"
              selectionColor={colors.primary}
              accessibilityLabel={`Portion of ${item.name} in grams`}
              accessibilityHint={showError && error ? error : "Type a number to change it"}
              className={`flex-1 min-w-0 min-h-touch mx-1 px-1 py-0 rounded-sm border bg-card text-center text-body font-bold text-foreground ${
                showError && error ? "border-danger" : "border-input"
              }`}
            />
          </Stepper>
        </View>
        <View className="flex-1" style={{ minWidth: 150 * textScale }}>
          <Stepper
            label="Servings"
            onMinus={() => cart.setQuantity(item.id, item.quantity - 1)}
            onPlus={() => cart.setQuantity(item.id, item.quantity + 1)}
          >
            <Text className="text-body font-bold text-foreground" accessibilityLiveRegion="polite">
              ×{item.quantity}
            </Text>
          </Stepper>
        </View>
      </View>
      {showError && error ? (
        <View className="flex-row items-start mt-2" accessibilityLiveRegion="polite">
          <CircleAlert size={16} color={colors.danger} style={{ marginTop: 2, marginRight: 6 }} />
          <Text className="flex-1 text-caption text-danger">{error}</Text>
        </View>
      ) : null}
      {standard ? (
        <View className="flex-row flex-wrap mt-3" accessibilityRole="radiogroup" accessibilityLabel={`Portion size of ${item.name}`}>
          {SIZES.map(({ label, factor }) => {
            const grams = Math.round(standard * factor);
            return (
              <Chip
                key={label}
                label={label}
                selected={!error && Math.round(item.portion_g) === grams}
                onPress={() => cart.setPortion(item.id, grams)}
              />
            );
          })}
        </View>
      ) : null}
    </View>
  );
}
