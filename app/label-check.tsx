import { Text } from "react-native";
import { useRouter } from "expo-router";
import { CheckCircle2, ScanText } from "lucide-react-native";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import Card from "@/components/Card";
import Banner from "@/components/Banner";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import TextField from "@/components/TextField";
import { markAdditiveCodes, parseIngredients } from "@/components/labelText";
import { CATEGORY_ADVICE, findAdditives, type AdditiveCategory } from "@/lib/additives";
import { useField } from "@/lib/useField";

const CAT: Record<AdditiveCategory, { label: string; tone: "danger" | "caution" | "info" }> = {
  phosphate: { label: "Phosphate additives", tone: "danger" },
  potassium: { label: "Potassium additives", tone: "caution" },
  sodium: { label: "Sodium sources", tone: "info" },
};

export default function LabelCheck() {
  const router = useRouter();
  const ingredients = useField(parseIngredients);
  const hits = ingredients.value ? findAdditives(markAdditiveCodes(ingredients.value)) : [];
  const cats = (Object.keys(CAT) as AdditiveCategory[]).filter((c) => hits.some((h) => h.category === c));

  return (
    <Screen header={<ScreenHeader title="Check a food label" subtitle="Find hidden phosphate, potassium and sodium" onBack={() => router.back()} />}>
      <MedicalDisclaimer />

      <Card className="mb-4">
        <TextField
          label="Ingredients"
          {...ingredients.props}
          placeholder="Type or paste the ingredients list, e.g. chicken, water, salt, sodium tripolyphosphate (INS 451)…"
          accessibilityLabel="Ingredients list"
          autoCorrect={false}
          multiline
          style={{ minHeight: 120, textAlignVertical: "top" }}
          containerClassName="mb-3"
        />
        <Text className="text-caption text-muted-foreground">
          Always compare with the packet.
        </Text>
      </Card>

      {ingredients.valid ? (
        hits.length === 0 ? (
          <Banner tone="success" icon={CheckCircle2} title="No phosphate or potassium additives found" message="Still check the sodium and potassium per serving on the nutrition table." />
        ) : (
          cats.map((c) => (
            <Banner
              key={c}
              tone={CAT[c].tone}
              icon={c === "phosphate" ? ScanText : undefined}
              title={CAT[c].label}
              message={`${hits.filter((h) => h.category === c).map((h) => `${h.name} ("${h.matched}")`).join(", ")}. ${CATEGORY_ADVICE[c]}`}
            />
          ))
        )
      ) : null}
    </Screen>
  );
}
