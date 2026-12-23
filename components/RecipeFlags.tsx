import { Text, View } from "react-native";
import type { ImportedRecipe } from "@/lib/importedRecipes";

/** Kidney-relevant ingredients spotted in an imported recipe. */
const NUTRIENT_CLASS = { sodium: "text-sodium", potassium: "text-potassium", phosphorus: "text-phosphorus" } as const;

export default function RecipeFlags({ flags }: { flags: ImportedRecipe["flags"] }) {
  if (!flags.length) {
    return <Text className="text-caption text-primary font-bold">No high-salt, potassium or phosphorus ingredients spotted.</Text>;
  }
  return (
    <View>
      {flags.map((f, i) => (
        <View key={i} className="mb-2">
          <Text className={`text-caption font-bold ${NUTRIENT_CLASS[f.nutrient]}`}>
            {f.nutrient[0].toUpperCase() + f.nutrient.slice(1)}: {f.ingredient}
          </Text>
          <Text className="text-caption text-foreground">{f.tip}</Text>
        </View>
      ))}
    </View>
  );
}

