import { Text, View } from "react-native";
import { Trash2 } from "lucide-react-native";
import Banner from "@/components/Banner";
import Card from "@/components/Card";
import Disclosure from "@/components/Disclosure";
import IconButton from "@/components/IconButton";
import StatusBadge from "@/components/StatusBadge";
import { approx } from "@/lib/estimate";
import { useTheme } from "@/lib/theme";
import type { CartItem } from "./cart";
import { boxColor } from "./PhotoWithBoxes";
import PortionControls from "./PortionControls";
import type { Cart } from "./useCart";

/** Detection confidence as icon + word + percentage, never colour alone. */
function ConfidenceChip({ value }: { value: number }) {
  const level = value >= 0.7 ? "safe" : value >= 0.4 ? "caution" : "danger";
  const word = { safe: "High", caution: "Check", danger: "Low" }[level];
  return <StatusBadge level={level} label={`${Math.round(value * 100)}% · ${word}`} className="mt-1" />;
}

export default function ReviewItem({ item, index, cart }: { item: CartItem; index: number; cart: Cart }) {
  const { colors } = useTheme();
  const q = item.quantity;
  const nutrients = [
    ["Calories", approx(item.calories * q, "kcal")],
    ["Potassium", approx(item.potassium_mg * q, "mg")],
    ["Phosphorus", approx(item.phosphorus_mg * q, "mg")],
    ["Sodium", approx(item.sodium_mg * q, "mg")],
    ["Protein", approx(item.protein_g * q, "g")],
    ["Carbs", approx(item.carbs_g * q, "g")],
    ["Fat", approx(item.fat_g * q, "g")],
  ];

  return (
    <Card className="mb-4">
      <View className="flex-row items-center mb-4">
        <View
          style={{
            width: 16,
            height: 16,
            borderRadius: 4,
            backgroundColor: item.bbox ? boxColor(index) : colors.mutedForeground,
          }}
        />
        <View className="flex-1 ml-2">
          <Text className="text-body font-bold text-foreground">{item.name}</Text>
          {item.added ? null : <ConfidenceChip value={item.confidence} />}
          <Text className="text-caption text-muted-foreground mt-1">
            {item.added ? "Added by you" : item.bbox ? "Portion estimated from photo size" : "Standard portion"}
            {!item.added && item.confidence < 0.4 ? " · Is this right? Remove it if not." : ""}
          </Text>
        </View>
        <IconButton icon={Trash2} tone="danger" accessibilityLabel={`Remove ${item.name}`} onPress={() => cart.remove(item)} />
      </View>

      {/* Not in food_db.json: nutrients would silently log as 0 */}
      {item.calories === 0 ? (
        <Banner
          tone="caution"
          message="Not in the food database, so nutrients show as 0. Remove it and add the food by name for accurate totals."
        />
      ) : null}

      <PortionControls item={item} cart={cart} />

      <Disclosure
        title="Nutrients"
        summary={`${approx(item.calories * q, "kcal")} · ${approx(item.sodium_mg * q, "mg")} sodium`}
        className="mt-1"
      >
        <View className="flex-row flex-wrap -mx-1">
          {nutrients.map(([label, value]) => (
            <View key={label} className="w-1/2 px-1 mb-2">
              <Text className="text-caption text-muted-foreground">{label}</Text>
              <Text className="text-body font-bold text-foreground">{value}</Text>
            </View>
          ))}
        </View>
      </Disclosure>
    </Card>
  );
}
