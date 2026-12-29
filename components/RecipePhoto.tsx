import { useState } from "react";
import { Image, View } from "react-native";
import { Leaf, Utensils } from "lucide-react-native";
import { SLOT_TONE } from "./IconSpot";
import type { Recipe } from "@/data/recipes";
import { RECIPE_PHOTOS } from "@/data/recipePhotos";
import { useTheme } from "@/lib/theme";

const SOFT = { primary: "bg-primary-soft", telang: "bg-telang-soft", mango: "bg-mango-soft", bandung: "bg-bandung-soft" };

/** Photo of the dish, or its meal colour and an icon while it loads or when there is none. */
export default function RecipePhoto({ recipe, size }: { recipe: Pick<Recipe, "id" | "slots">; size?: number }) {
  const { colors } = useTheme();
  const [ready, setReady] = useState(false);
  const photo = RECIPE_PHOTOS[recipe.id];
  const tone = recipe.slots.length ? SLOT_TONE[recipe.slots[0]] : "primary";
  const Icon = recipe.slots.length ? Utensils : Leaf;
  return (
    <View
      className={`items-center justify-center overflow-hidden ${SOFT[tone]} ${size ? "rounded-sm" : ""}`}
      style={size ? { width: size, height: size } : { width: "100%", height: "100%" }}
      accessible={false}
    >
      {photo && ready ? null : <Icon size={size ? 24 : 48} color={colors[tone]} />}
      {photo ? (
        <Image
          source={photo.source}
          onLoad={() => setReady(true)}
          resizeMode="cover"
          style={{ position: "absolute", width: "100%", height: "100%" }}
        />
      ) : null}
    </View>
  );
}
