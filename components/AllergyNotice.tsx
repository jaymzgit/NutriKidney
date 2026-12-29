import { Text, View } from "react-native";
import { AlertOctagon } from "lucide-react-native";
import { useRouter } from "expo-router";
import Banner from "./Banner";
import type { AllergyCheck } from "@/lib/allergies";
import { useTheme } from "@/lib/theme";

const describe = (check: AllergyCheck) =>
  check.hits.map((h) => `${h.foods.join(", ")} (you saved "${h.saved}")`).join("; ");

/** One line for lists. Shows nothing when no saved allergy was spotted. */
export function AllergyTag({ check, className = "" }: { check: AllergyCheck; className?: string }) {
  const { colors } = useTheme();
  if (!check.hits.length) return null;
  return (
    <View className={`flex-row items-start ${className}`}>
      <AlertOctagon size={18} color={colors.danger} style={{ marginTop: 2 }} />
      <Text className="flex-1 ml-2 text-caption font-bold text-danger">Allergy warning: {describe(check)}</Text>
    </View>
  );
}

/**
 * Allergy result for one recipe. It warns, or says nothing was spotted and to
 * check anyway. It must never say a recipe is safe.
 */
export default function AllergyNotice({ check }: { check: AllergyCheck }) {
  const router = useRouter();
  const settings = () => router.navigate("/settings?tab=diet");
  if (!check.saved.length) return null;
  const unread = check.unchecked.length
    ? ` We can't read ${check.unchecked.join(", ")}. Add the name in English or Malay so we can look for it.`
    : "";
  if (check.hits.length) {
    return (
      <Banner
        tone="danger"
        title="Allergy warning"
        message={`This recipe lists ${describe(check)}. Choose another recipe, or ask your doctor or dietitian first.${unread}`}
      />
    );
  }
  return (
    <Banner
      tone={unread ? "caution" : "info"}
      title="Check for your allergies"
      message={`We didn't spot ${check.saved.filter((s) => !check.unchecked.includes(s)).join(", ") || "your allergies"} in the text, but we can miss things. Read every label.${unread}`}
      onPress={unread ? settings : undefined}
    />
  );
}

/** How the warnings work, once per list. */
export function AllergyListNote({ saved, unchecked }: { saved: string[]; unchecked: string[] }) {
  const router = useRouter();
  return (
    <Banner
      tone={unchecked.length ? "caution" : "info"}
      title={saved.length ? `Allergy warnings: ${saved.join(", ")}` : "Any food allergies?"}
      message={
        unchecked.length
          ? `We can't read ${unchecked.join(", ")}. Add the name in English or Malay so we can look for it.`
          : saved.length
          ? "No warning doesn't mean a recipe is safe. Always check the ingredients."
          : "Save them in Settings and we'll warn you. If you have none, enter none."
      }
      onPress={() => router.navigate("/settings?tab=diet")}
    />
  );
}
