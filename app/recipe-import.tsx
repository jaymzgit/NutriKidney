import { useState } from "react";
import { Alert, Linking, Pressable, Text, TextInput, View } from "react-native";
import { useRouter } from "expo-router";
import { Download, ExternalLink, Link2, Save } from "lucide-react-native";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import Card from "@/components/Card";
import SectionTitle from "@/components/SectionTitle";
import Button from "@/components/Button";
import Banner from "@/components/Banner";
import TextField from "@/components/TextField";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import { useToast } from "@/components/Toast";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/AuthContext";
import { importFromUrl, useImportedRecipes, type ImportedRecipe } from "@/lib/importedRecipes";
import RecipeFlags from "@/components/RecipeFlags";

type Draft = Omit<ImportedRecipe, "id" | "importedAt">;

export default function RecipeImport() {
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { add } = useImportedRecipes(user?.id);
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [draft, setDraft] = useState<Draft | null>(null);

  const fromUrl = async () => {
    setLoading(true);
    try {
      setDraft(await importFromUrl(url.trim()));
    } catch (e: any) {
      const m = String(e?.message ?? "");
      Alert.alert("Couldn't import", m.includes("422") ? "No recipe found on that page. Open the recipe's own page and copy its link." : "Check the link and your internet connection.");
    } finally {
      setLoading(false);
    }
  };

  const onSave = async () => {
    if (!draft) return;
    await add(draft);
    toast("Recipe saved to My recipes");
    router.back();
  };

  return (
    <Screen
      header={<ScreenHeader title="Import a recipe" subtitle="From a web link" onBack={() => router.back()} />}
      footer={draft ? <Button icon={Save} onPress={onSave}>Save to My recipes</Button> : undefined}
    >
      <MedicalDisclaimer />

      {!draft ? (
        <Card className="mb-4">
          <SectionTitle icon={Link2} title="From a web page" />
          <TextField
            label="Recipe link"
            value={url}
            onChangeText={setUrl}
            placeholder="https://…"
            autoCapitalize="none"
            keyboardType="url"
          />
          <Button icon={Download} onPress={fromUrl} loading={loading} disabled={url.trim().length < 8}>
            Import
          </Button>
        </Card>
      ) : (
        <>
          <TextField label="Title" value={draft.title} onChangeText={(t) => setDraft({ ...draft, title: t })} />
          {draft.url ? (
            <Pressable onPress={() => Linking.openURL(draft.url!)} accessibilityRole="link" className="flex-row items-center mb-4">
              <ExternalLink size={16} color={colors.info} />
              <Text className="text-caption text-info ml-1" numberOfLines={1}>{draft.url}</Text>
            </Pressable>
          ) : null}

          <Banner
            tone="caution"
            title="Potassium and phosphorus unknown"
            message="Recipe sites don't list them, so we can't score this recipe. Check the flagged ingredients below."
          />

          <Card className="mb-4">
            <SectionTitle title="Kidney check" />
            <RecipeFlags flags={draft.flags} />
            {draft.nutrition.sodium_mg != null || draft.nutrition.protein_g != null ? (
              <Text className="text-caption text-muted-foreground mt-2">
                The page says per serving:
                {draft.nutrition.calories != null ? ` ${draft.nutrition.calories} kcal` : ""}
                {draft.nutrition.sodium_mg != null ? ` · sodium ${draft.nutrition.sodium_mg} mg` : ""}
                {draft.nutrition.protein_g != null ? ` · protein ${draft.nutrition.protein_g} g` : ""}
              </Text>
            ) : null}
          </Card>

          <Card className="mb-4">
            <SectionTitle title={`Ingredients${draft.servings ? ` · ${draft.servings}` : ""}`} />
            {draft.ingredients.map((i, n) => <Text key={n} className="text-body text-foreground mb-1">• {i}</Text>)}
          </Card>
          {draft.steps.length ? (
            <Card className="mb-4">
              <SectionTitle title="Steps" />
              {draft.steps.map((s, n) => <Text key={n} className="text-body text-foreground mb-2">{n + 1}. {s}</Text>)}
            </Card>
          ) : null}
          <Button variant="ghost" onPress={() => setDraft(null)}>Start again</Button>
        </>
      )}
    </Screen>
  );
}
