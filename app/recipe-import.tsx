import { useEffect, useRef, useState } from "react";
import { Linking, Pressable, Text } from "react-native";
import { useRouter } from "expo-router";
import { Download, ExternalLink, Save, X } from "lucide-react-native";
import Screen from "@/components/Screen";
import ScreenHeader from "@/components/ScreenHeader";
import Card from "@/components/Card";
import SectionTitle from "@/components/SectionTitle";
import Button from "@/components/Button";
import Banner from "@/components/Banner";
import WaitState from "@/components/WaitState";
import AllergyNotice from "@/components/AllergyNotice";
import { checkAllergies } from "@/lib/allergies";
import { ApiError, friendlyError, isCancelled } from "@/lib/api";
import { parseRecipeLink } from "@/lib/recipeLink";
import { useField } from "@/lib/useField";
import TextField from "@/components/TextField";
import MedicalDisclaimer from "@/components/MedicalDisclaimer";
import { useToast } from "@/components/Toast";
import { useTheme } from "@/lib/theme";
import { useAuth } from "@/lib/AuthContext";
import { importFromUrl, useImportedRecipes, type ImportedRecipe } from "@/lib/importedRecipes";
import RecipeFlags from "@/components/RecipeFlags";

/** What went wrong and what to do about it. */
function importError(e: unknown): string {
  const status = e instanceof ApiError ? e.status : 0;
  if (status === 422) return "No recipe found on that page. Open the recipe's own page and copy its link.";
  if (status === 400) return "That website couldn't be found. Check the link for typing mistakes.";
  if (status === 413) return "That page is too large to read. Try the recipe on another website.";
  if (status === 502) return "That website didn't answer. Try again later, or use another website.";
  return friendlyError(e);
}

type Draft = Omit<ImportedRecipe, "id" | "importedAt">;

export default function RecipeImport() {
  const router = useRouter();
  const toast = useToast();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { add } = useImportedRecipes(user?.id);
  const link = useField(parseRecipeLink);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const request = useRef<AbortController | null>(null);
  // Leaving the screen stops the import.
  useEffect(() => () => request.current?.abort(), []);
  const [draft, setDraft] = useState<Draft | null>(null);

  const fromUrl = async () => {
    setError(null);
    if (!link.check() || !link.value) return;
    const controller = new AbortController();
    request.current = controller;
    setLoading(true);
    try {
      setDraft(await importFromUrl(link.value, controller.signal));
    } catch (e) {
      if (!isCancelled(e)) setError(importError(e));
    } finally {
      setLoading(false);
    }
  };

  const onSave = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      await add({ ...draft, title: draft.title.trim() || "Imported recipe" });
      toast("Recipe saved to My recipes");
      router.back();
    } catch {
      toast("Couldn't save the recipe. Please try again.", "danger");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen
      header={<ScreenHeader title="Import a recipe" subtitle="From a web link" onBack={() => router.back()} />}
      footer={draft ? <Button icon={Save} onPress={onSave} loading={saving} loadingLabel="Saving…">Save to My recipes</Button> : undefined}
    >
      <MedicalDisclaimer />

      {loading ? (
        <Card className="mb-4">
          <WaitState
            title="Reading the recipe page"
            slowMessage="This is taking longer than usual. The website may be slow, or our server may be starting up."
            actions={[{ label: "Cancel", icon: X, onPress: () => request.current?.abort() }]}
          />
        </Card>
      ) : !draft ? (
        <Card className="mb-4">
          <SectionTitle title="From a web page" />
          <TextField
            label="Recipe link"
            {...link.props}
            onChangeText={(t) => {
              link.setText(t);
              setError(null);
            }}
            error={error ?? link.props.error}
            hint="Copy the address of the recipe's own page and paste it here."
            placeholder="https://…"
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="go"
            onSubmitEditing={fromUrl}
            keyboardType="url"
          />
          <Button icon={Download} onPress={fromUrl}>
            Import
          </Button>
        </Card>
      ) : (
        <>
          <AllergyNotice check={checkAllergies(user?.food_allergies, [draft.title, ...draft.ingredients, ...draft.steps])} />
          <TextField label="Title" value={draft.title} onChangeText={(t) => setDraft({ ...draft, title: t })} />
          {draft.url ? (
            <Pressable onPress={() => Linking.openURL(draft.url!)} accessibilityRole="link" className="flex-row items-center min-h-touch mb-4 active:opacity-70">
              <ExternalLink size={16} color={colors.info} />
              <Text className="flex-1 text-caption text-info ml-1" numberOfLines={1}>{draft.url}</Text>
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
