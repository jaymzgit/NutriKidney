import { useState } from "react";
import { Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { CheckCircle2, ScanText } from "lucide-react-native";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import Card from "@/components/Card";
import SectionTitle from "@/components/SectionTitle";
import Banner from "@/components/Banner";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import { useTheme } from "@/lib/theme";
import { CATEGORY_ADVICE, findAdditives, type AdditiveCategory } from "@/lib/additives";

const CAT: Record<AdditiveCategory, { label: string; tone: "danger" | "caution" | "info" }> = {
  phosphate: { label: "Phosphate additives", tone: "danger" },
  potassium: { label: "Potassium additives", tone: "caution" },
  sodium: { label: "Sodium sources", tone: "info" },
};

export default function LabelCheck() {
  const router = useRouter();
  const { colors } = useTheme();
  const [text, setText] = useState("");
  const hits = text.trim().length > 2 ? findAdditives(text) : [];
  const cats = (Object.keys(CAT) as AdditiveCategory[]).filter((c) => hits.some((h) => h.category === c));

  return (
    <Screen header={<ScreenHeader title="Check a food label" subtitle="Find hidden phosphate, potassium and sodium" onBack={() => router.back()} />}>
      <MedicalDisclaimer />

      <Card className="mb-4">
        <SectionTitle title="Ingredients" />
        <TextInput
          value={text}
          onChangeText={setText}
          placeholder="Type or paste the ingredients list, e.g. chicken, water, salt, sodium tripolyphosphate (INS 451)…"
          placeholderTextColor={colors.mutedForeground}
          selectionColor={colors.primary}
          multiline
          accessibilityLabel="Ingredients list"
          className="min-h-[120px] rounded-sm border border-input px-4 py-3 text-body text-foreground mb-3"
          style={{ textAlignVertical: "top" }}
        />
        <Text className="text-caption text-muted-foreground">
          Always compare with the packet.
        </Text>
      </Card>

      {text.trim().length > 2 ? (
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
